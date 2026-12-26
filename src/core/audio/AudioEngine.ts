import * as Tone from 'tone';
import type { OneShotFxKind } from '../../assets/sounds/oneShotFx';
import { FrankenSynthEngine } from '../frankensound/FrankenSynthEngine';
import type { FrankenPatch } from '../frankensound/types';
import { FxRack } from './FxRack';
import { JamCompanion, STARTER_JAM_LOOPS } from './JamCompanion';
import { PresetRegistry } from './PresetRegistry';
import { BasicSoundFontLoader } from './SoundFontLoader';
import type {
  AudioPresetDefinition,
  DrumPadSpec,
  FxModuleId,
  FxRackState,
  JamLoopDefinition,
  SoundFontMetadata,
} from './types';

function midiToFrequency(note: number): number {
  return Tone.Frequency(note, 'midi').toFrequency();
}

interface DrumVoiceBank {
  kick: Tone.MembraneSynth;
  snare: Tone.NoiseSynth;
  hihatClosed: Tone.MetalSynth;
  hihatOpen: Tone.MetalSynth;
  tomLow: Tone.MembraneSynth;
  tomHigh: Tone.MembraneSynth;
  crash: Tone.MetalSynth;
  ride: Tone.MetalSynth;
  output: Tone.Gain;
  dispose: () => void;
}

function createDrumVoiceBank(): DrumVoiceBank {
  const output = new Tone.Gain(1);

  const kick = new Tone.MembraneSynth({
    pitchDecay: 0.045,
    octaves: 6,
    envelope: { attack: 0.001, decay: 0.28, sustain: 0, release: 0.12 },
    volume: -2,
  }).connect(output);

  const snare = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.002, decay: 0.17, sustain: 0 },
    volume: -6,
  }).connect(output);

  const hihatClosed = new Tone.MetalSynth({
    envelope: { attack: 0.001, decay: 0.055, release: 0.01 },
    harmonicity: 5.1,
    modulationIndex: 32,
    resonance: 4500,
    octaves: 1.5,
    volume: -15,
  }).connect(output);

  const hihatOpen = new Tone.MetalSynth({
    envelope: { attack: 0.002, decay: 0.32, release: 0.12 },
    harmonicity: 5.1,
    modulationIndex: 34,
    resonance: 4000,
    octaves: 1.5,
    volume: -14,
  }).connect(output);

  const tomLow = new Tone.MembraneSynth({
    pitchDecay: 0.06,
    octaves: 3,
    envelope: { attack: 0.002, decay: 0.34, sustain: 0, release: 0.12 },
    volume: -4,
  }).connect(output);

  const tomHigh = new Tone.MembraneSynth({
    pitchDecay: 0.05,
    octaves: 3,
    envelope: { attack: 0.002, decay: 0.24, sustain: 0, release: 0.1 },
    volume: -4,
  }).connect(output);

  const crash = new Tone.MetalSynth({
    envelope: { attack: 0.003, decay: 0.95, release: 0.4 },
    harmonicity: 3.8,
    modulationIndex: 42,
    resonance: 3400,
    octaves: 2,
    volume: -12,
  }).connect(output);

  const ride = new Tone.MetalSynth({
    envelope: { attack: 0.002, decay: 0.52, release: 0.22 },
    harmonicity: 6.2,
    modulationIndex: 28,
    resonance: 5200,
    octaves: 1.4,
    volume: -14,
  }).connect(output);

  return {
    kick,
    snare,
    hihatClosed,
    hihatOpen,
    tomLow,
    tomHigh,
    crash,
    ride,
    output,
    dispose() {
      kick.dispose();
      snare.dispose();
      hihatClosed.dispose();
      hihatOpen.dispose();
      tomLow.dispose();
      tomHigh.dispose();
      crash.dispose();
      ride.dispose();
      output.dispose();
    },
  };
}

/**
 * Core AudioEngine built on Tone.js.
 * - Mandatory hearing-protection master limiter: Tone.Limiter(-1) at the output stage.
 * - Safe AudioContext unlock only after explicit user interaction.
 * - Supports PresetRegistry (standard synth, FM synth, synthesized drum kit), FX Rack,
 *   Jam Companion, Pitch Bend, Mod Wheel, Sustain pedal, Master Volume, and SF2 metadata loader.
 */
export class AudioEngine {
  readonly presets: PresetRegistry;
  readonly soundFonts: BasicSoundFontLoader;

  private masterGain: Tone.Gain | null = null;
  private insertDistortion: Tone.Distortion | null = null;
  private insertChorus: Tone.Chorus | null = null;
  private insertCrusher: Tone.BitCrusher | null = null;
  private insertAutoWah: Tone.AutoWah | null = null;
  private masterLimiter: Tone.Limiter | null = null;
  private spectrumAnalyser: Tone.Analyser | null = null;
  private waveformAnalyser: Tone.Analyser | null = null;
  private mediaStreamDest: MediaStreamAudioDestinationNode | null = null;
  private fxRack: FxRack | null = null;
  private jamCompanion: JamCompanion | null = null;
  private frankenSynth: FrankenSynthEngine | null = null;
  private auxSynth: Tone.PolySynth<Tone.Synth> | null = null;
  private presetFilter: Tone.Filter | null = null;
  private standardSynth: Tone.PolySynth<Tone.Synth> | null = null;
  private fmSynth: Tone.PolySynth<Tone.FMSynth> | null = null;
  private sf2Sampler: Tone.Sampler | null = null;
  private activeSf2Name: string | null = null;
  private fxSynth: Tone.Synth | null = null;
  private fxNoise: Tone.NoiseSynth | null = null;
  private drumBank: DrumVoiceBank | null = null;

  private unlocked = false;
  private playVoiceMode: 'preset' | 'franken' | 'sf2' = 'preset';
  private activePreset: AudioPresetDefinition;
  private pendingFrankenPatch: FrankenPatch | null = null;
  private pendingCustomSample: AudioBuffer | null = null;
  private masterVolume = 0.82;
  private pitchBend = 0; // -1..+1 (±2 semitones)
  private modWheel = 0; // 0..1
  private sustainDown = false;

  private heldNotes = new Set<number>();
  private sustainedNotes = new Set<number>();

  constructor(presets: PresetRegistry = new PresetRegistry()) {
    this.presets = presets;
    this.soundFonts = new BasicSoundFontLoader();
    this.activePreset = this.presets.getDefault();
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  /** Must be called from a user gesture (click / keydown) to unlock Web Audio safely. */
  async unlock(): Promise<boolean> {
    await Tone.start();
    if (Tone.getContext().state !== 'running') {
      await Tone.getContext().resume();
    }
    this.ensureGraph();
    this.unlocked = Tone.getContext().state === 'running';
    return this.unlocked;
  }

  getPresets(): AudioPresetDefinition[] {
    return this.presets.getAll();
  }

  getActivePreset(): AudioPresetDefinition {
    return this.activePreset;
  }

  getPlayVoiceMode(): 'preset' | 'franken' | 'sf2' {
    return this.playVoiceMode;
  }

  setPlayVoiceMode(mode: 'preset' | 'franken' | 'sf2'): void {
    if (this.playVoiceMode === mode) return;
    this.releaseAllNotes();
    this.playVoiceMode = mode;
  }

  getActiveSf2Name(): string | null {
    return this.activeSf2Name;
  }

  /** Lazily decode an .sf2 sample zone from sdta/smpl into a playable 61-key Tone.Sampler. */
  activateSoundFontSample(sf2Id: string, sampleIndex = 0): boolean {
    this.ensureGraph();
    const zone = this.soundFonts.extractSampleZone(sf2Id, sampleIndex);
    if (!zone || !this.fxRack) return false;

    const rawCtx = Tone.getContext().rawContext;
    const audioBuf = rawCtx.createBuffer(1, zone.pcm.length, zone.sampleRate);
    audioBuf.getChannelData(0).set(zone.pcm);

    if (this.sf2Sampler) {
      this.sf2Sampler.releaseAll();
      this.sf2Sampler.dispose();
    }
    const rootName = Tone.Frequency(zone.rootPitch, 'midi').toNote();
    const toneBuf = new Tone.ToneAudioBuffer(audioBuf);
    this.sf2Sampler = new Tone.Sampler({
      urls: { [rootName]: toneBuf },
    }).connect(this.fxRack.input);
    this.activeSf2Name = zone.name;
    this.playVoiceMode = 'sf2';
    return true;
  }

  /** Plays a short crisp pulse for the Tap Latency Calibration Wizard. */
  playCalibrationPulse(): void {
    if (!this.unlocked) return;
    this.ensureGraph();
    this.fxSynth?.triggerAttackRelease('C6', '32n', Tone.now(), 0.75);
  }

  /** Synthesizes one of 20 procedural One-Shot FX routed safely before Tone.Limiter(-1). */
  triggerOneShotFx(kind: OneShotFxKind): void {
    if (!this.unlocked) return;
    this.ensureGraph();
    const now = Tone.now();
    const synth = this.fxSynth;
    const noise = this.fxNoise;
    if (!synth || !noise) return;

    switch (kind) {
      case 'riser':
        synth.oscillator.type = 'sawtooth';
        synth.triggerAttack(180, now, 0.7);
        synth.frequency.exponentialRampToValueAtTime(1800, now + 0.9);
        synth.triggerRelease(now + 0.95);
        break;
      case 'bassDrop':
      case 'subDrop':
        synth.oscillator.type = 'sine';
        synth.triggerAttack(kind === 'subDrop' ? 110 : 150, now, 0.95);
        synth.frequency.exponentialRampToValueAtTime(32, now + 0.75);
        synth.triggerRelease(now + 0.8);
        break;
      case 'scratch':
        synth.oscillator.type = 'sawtooth';
        synth.triggerAttack(420, now, 0.75);
        synth.frequency.linearRampToValueAtTime(1100, now + 0.08);
        synth.frequency.linearRampToValueAtTime(240, now + 0.18);
        synth.triggerRelease(now + 0.22);
        break;
      case 'horrorScreech':
        synth.oscillator.type = 'square';
        synth.triggerAttack(1480, now, 0.6);
        synth.frequency.linearRampToValueAtTime(2150, now + 0.25);
        synth.frequency.linearRampToValueAtTime(920, now + 0.55);
        synth.triggerRelease(now + 0.6);
        noise.triggerAttackRelease('4n', now, 0.45);
        break;
      case 'staticBurst':
      case 'vinylCrackle':
        noise.triggerAttackRelease(kind === 'vinylCrackle' ? '32n' : '8n', now, 0.7);
        break;
      case 'coin8bit':
        synth.oscillator.type = 'square';
        synth.triggerAttackRelease('B5', '32n', now, 0.75);
        synth.triggerAttackRelease('E6', '8n', now + 0.07, 0.75);
        break;
      case 'laser8bit':
        synth.oscillator.type = 'square';
        synth.triggerAttack(1600, now, 0.7);
        synth.frequency.exponentialRampToValueAtTime(160, now + 0.18);
        synth.triggerRelease(now + 0.2);
        break;
      case 'powerUp8bit':
        synth.oscillator.type = 'square';
        [523, 659, 784, 1046].forEach((f, idx) => {
          synth.triggerAttackRelease(f, '32n', now + idx * 0.06, 0.7);
        });
        break;
      case 'gameOver':
        synth.oscillator.type = 'square';
        [440, 392, 349, 293].forEach((f, idx) => {
          synth.triggerAttackRelease(f, '16n', now + idx * 0.12, 0.7);
        });
        break;
      case 'bossHit':
      case 'cinematicBoom':
        synth.oscillator.type = 'triangle';
        synth.triggerAttack(120, now, 0.95);
        synth.frequency.exponentialRampToValueAtTime(28, now + 0.45);
        synth.triggerRelease(now + 0.5);
        noise.triggerAttackRelease('8n', now, 0.65);
        break;
      case 'glitchStutter':
        synth.oscillator.type = 'square';
        for (let i = 0; i < 5; i += 1) {
          synth.triggerAttackRelease(300 + i * 190, '64n', now + i * 0.045, 0.65);
        }
        break;
      case 'reverseCrash':
        noise.triggerAttackRelease('2n', now, 0.6);
        break;
      case 'vocalYeah':
      case 'vocalHey':
        synth.oscillator.type = 'sawtooth';
        synth.triggerAttack(kind === 'vocalYeah' ? 280 : 390, now, 0.7);
        synth.frequency.linearRampToValueAtTime(kind === 'vocalYeah' ? 340 : 310, now + 0.2);
        synth.triggerRelease(now + 0.28);
        break;
      case 'cyberAlarm':
        synth.oscillator.type = 'sawtooth';
        synth.triggerAttackRelease(880, '16n', now, 0.65);
        synth.triggerAttackRelease(660, '16n', now + 0.14, 0.65);
        break;
      case 'industrialClang':
        this.drumBank?.crash.triggerAttackRelease('4n', now, 0.9);
        break;
      case 'airhorn':
        synth.oscillator.type = 'sawtooth';
        synth.triggerAttackRelease('G4', '16n', now, 0.8);
        synth.triggerAttackRelease('G4', '16n', now + 0.11, 0.8);
        synth.triggerAttackRelease('G4', '4n', now + 0.22, 0.85);
        break;
    }
  }

  applyFrankenPatch(patch: FrankenPatch): void {
    this.pendingFrankenPatch = structuredClone(patch);
    this.frankenSynth?.applyPatch(patch);
  }

  setFrankenCustomSample(buffer: AudioBuffer | null): void {
    this.pendingCustomSample = buffer;
    this.frankenSynth?.setCustomSampleBuffer(buffer);
  }

  /** Connect an external core audio node (e.g. StudioEngine / MicSampler) before Tone.Limiter(-1). */
  getMasterInputNode(): Tone.Gain {
    this.ensureGraph();
    return this.masterGain!;
  }

  /** Play a short auxiliary accompaniment note (used by Learn mode auto-hand / preview) safely through master limiter. */
  playAuxNote(midiNote: number, durationSec: number, velocity = 0.65): void {
    if (!this.unlocked) return;
    this.ensureGraph();
    const freq = midiToFrequency(midiNote);
    this.auxSynth?.triggerAttackRelease(freq, Math.max(0.05, durationSec), Tone.now(), velocity);
  }

  /** Apply live WAM2 insert plugin DSP parameters before Tone.Limiter(-1). */
  applyWam2InsertParams(
    descriptorId: string,
    params: ReadonlyArray<{ id: string; value: number }>,
    bypassed: boolean
  ): void {
    if (!this.unlocked) return;
    this.ensureGraph();
    const get = (k: string, def = 0.5) => params.find((p) => p.id === k)?.value ?? def;
    const wet = bypassed ? 0 : get('mix', 0.65);

    switch (descriptorId) {
      case 'wam2-metal-amp':
      case 'wam2-tape-sat':
        if (this.insertDistortion) {
          const drv = descriptorId === 'wam2-metal-amp' ? get('gain', 0.68) : get('drive', 0.42);
          this.insertDistortion.distortion = 0.1 + drv * 0.9;
          this.insertDistortion.wet.rampTo(wet, 0.02);
        }
        break;
      case 'wam2-dim-chorus':
        if (this.insertChorus) {
          this.insertChorus.frequency.value = 0.4 + get('rate', 0.35) * 4.5;
          this.insertChorus.depth = get('depth', 0.65);
          this.insertChorus.wet.rampTo(wet, 0.02);
        }
        break;
      case 'wam2-bit-shred':
        if (this.insertCrusher) {
          this.insertCrusher.bits.value = Math.max(3, Math.round(16 - get('bits', 0.5) * 12));
          this.insertCrusher.wet.rampTo(wet, 0.02);
        }
        break;
      case 'wam2-auto-wah':
        if (this.insertAutoWah) {
          this.insertAutoWah.sensitivity = -30 + get('sensitivity', 0.62) * 30;
          this.insertAutoWah.Q.value = 1 + get('resonance', 0.58) * 6;
          this.insertAutoWah.wet.rampTo(wet, 0.02);
        }
        break;
    }
  }

  /** Expose master audio stream (post-limiter) for Banger Reels video capture and WAV recording. */
  getMasterAudioStream(): MediaStream | null {
    this.ensureGraph();
    return this.mediaStreamDest?.stream ?? null;
  }

  /** Returns normalized time-domain waveform samples (-1..+1) for the 60 FPS oscilloscope. */
  getWaveformSamples(): number[] {
    if (!this.waveformAnalyser || !this.unlocked) {
      return [];
    }
    const raw = this.waveformAnalyser.getValue();
    if (!(raw instanceof Float32Array)) return [];
    return Array.from(raw);
  }

  selectPreset(presetId: string): AudioPresetDefinition {
    const next = this.presets.getById(presetId);
    if (!next) return this.activePreset;

    this.releaseAllNotes();
    this.playVoiceMode = 'preset';
    this.activePreset = next;

    if (this.unlocked) {
      this.applyActivePresetToGraph();
    }
    return this.activePreset;
  }

  noteOn(midiNote: number, velocity = 0.82): void {
    if (!this.unlocked) return;
    this.ensureGraph();

    const safeVel = Math.max(0.05, Math.min(1, velocity));
    this.heldNotes.add(midiNote);
    this.sustainedNotes.delete(midiNote);

    if (this.playVoiceMode === 'franken') {
      this.frankenSynth?.noteOn(midiNote, safeVel);
      return;
    }

    if (this.playVoiceMode === 'sf2' && this.sf2Sampler) {
      this.sf2Sampler.triggerAttack(midiToFrequency(midiNote), Tone.now(), safeVel);
      return;
    }

    if (this.activePreset.engine === 'drums') {
      this.triggerDrumNote(midiNote, safeVel);
      return;
    }

    const freq = midiToFrequency(midiNote);
    if (this.activePreset.engine === 'fm') {
      this.fmSynth?.triggerAttack(freq, Tone.now(), safeVel);
    } else {
      this.standardSynth?.triggerAttack(freq, Tone.now(), safeVel);
    }
  }

  noteOff(midiNote: number): void {
    this.heldNotes.delete(midiNote);
    if (!this.unlocked) return;

    if (this.playVoiceMode === 'franken') {
      this.frankenSynth?.noteOff(midiNote);
      return;
    }

    if (this.playVoiceMode === 'sf2' && this.sf2Sampler) {
      this.sf2Sampler.triggerRelease(midiToFrequency(midiNote), Tone.now());
      return;
    }

    if (this.activePreset.engine === 'drums') return;

    if (this.sustainDown) {
      this.sustainedNotes.add(midiNote);
      return;
    }

    const freq = midiToFrequency(midiNote);
    if (this.activePreset.engine === 'fm') {
      this.fmSynth?.triggerRelease(freq, Tone.now());
    } else {
      this.standardSynth?.triggerRelease(freq, Tone.now());
    }
  }

  releaseAllNotes(): void {
    this.heldNotes.clear();
    this.sustainedNotes.clear();
    this.standardSynth?.releaseAll(Tone.now());
    this.fmSynth?.releaseAll(Tone.now());
    this.frankenSynth?.releaseAll();
  }

  setSustain(down: boolean): void {
    if (this.sustainDown === down) return;
    this.sustainDown = down;
    this.frankenSynth?.setSustain(down);
    if (!down && this.unlocked) {
      for (const note of this.sustainedNotes) {
        if (!this.heldNotes.has(note)) {
          const freq = midiToFrequency(note);
          this.standardSynth?.triggerRelease(freq, Tone.now());
          this.fmSynth?.triggerRelease(freq, Tone.now());
        }
      }
      this.sustainedNotes.clear();
    }
  }

  /** Pitch Bend normalized -1..+1 (±200 cents). */
  setPitchBend(value: number): void {
    this.pitchBend = Math.max(-1, Math.min(1, value));
    const detuneCents = this.pitchBend * 200;
    this.standardSynth?.set({ detune: detuneCents });
    this.fmSynth?.set({ detune: detuneCents });
    this.frankenSynth?.setPitchBend(this.pitchBend);
  }

  /** Mod Wheel normalized 0..1 — dynamically opens/modulates preset brightness or FM index. */
  setModWheel(value: number): void {
    this.modWheel = Math.max(0, Math.min(1, value));
    if (!this.unlocked) return;

    if (this.activePreset.engine === 'fm' && this.activePreset.fmConfig && this.fmSynth) {
      const baseIndex = this.activePreset.fmConfig.modulationIndex;
      this.fmSynth.set({ modulationIndex: baseIndex + this.modWheel * 14 });
    } else if (this.presetFilter && this.activePreset.standardConfig) {
      const baseCutoff = this.activePreset.standardConfig.filterCutoffHz ?? 6000;
      const target = Math.min(18000, baseCutoff + this.modWheel * 8500);
      this.presetFilter.frequency.rampTo(target, 0.03);
    }
  }

  setMasterVolume(value01: number): void {
    this.masterVolume = Math.max(0, Math.min(1, value01));
    if (this.masterGain) {
      this.masterGain.gain.rampTo(this.masterVolume, 0.03);
    }
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  // --- FX Rack delegation ---

  getFxState(): FxRackState {
    if (!this.fxRack) {
      return {
        filter: { id: 'filter', enabled: true, amount: 0.92, secondary: 0.15 },
        drive: { id: 'drive', enabled: false, amount: 0.45, secondary: 0.65 },
        delay: { id: 'delay', enabled: false, amount: 0.28, secondary: 0.35 },
        reverb: { id: 'reverb', enabled: true, amount: 0.22, secondary: 0.55 },
      };
    }
    return this.fxRack.getState();
  }

  setFxEnabled(id: FxModuleId, enabled: boolean): FxRackState {
    this.ensureGraph();
    return this.fxRack!.setModuleEnabled(id, enabled);
  }

  setFxAmount(id: FxModuleId, amount: number): FxRackState {
    this.ensureGraph();
    return this.fxRack!.setModuleAmount(id, amount);
  }

  setFxSecondary(id: FxModuleId, secondary: number): FxRackState {
    this.ensureGraph();
    return this.fxRack!.setModuleSecondary(id, secondary);
  }

  nudgeFxAmount(id: FxModuleId, deltaSteps: number): FxRackState {
    this.ensureGraph();
    return this.fxRack!.nudgeModuleAmount(id, deltaSteps);
  }

  // --- Jam Companion delegation ---

  getJamLoops(): readonly JamLoopDefinition[] {
    if (!this.jamCompanion) {
      return STARTER_JAM_LOOPS;
    }
    return this.jamCompanion.getLoops();
  }

  /** Returns normalized FFT bins (0..1) from the master output analyser for the header mini visualizer. */
  getSpectrumLevels(barCount = 16): number[] {
    if (!this.spectrumAnalyser || !this.unlocked) {
      return Array.from({ length: barCount }, () => 0);
    }
    const raw = this.spectrumAnalyser.getValue();
    if (!(raw instanceof Float32Array) || raw.length === 0) {
      return Array.from({ length: barCount }, () => 0);
    }
    const binsPerBar = Math.max(1, Math.floor(raw.length / barCount));
    const result: number[] = [];
    for (let i = 0; i < barCount; i += 1) {
      let sum = 0;
      let count = 0;
      const start = i * binsPerBar;
      const end = Math.min(raw.length, start + binsPerBar);
      for (let j = start; j < end; j += 1) {
        const db = raw[j] ?? -100;
        const norm = Math.max(0, Math.min(1, (db + 90) / 70));
        sum += norm;
        count += 1;
      }
      result.push(count > 0 ? sum / count : 0);
    }
    return result;
  }

  setJamLoop(loopId: string): { loopId: string; bpm: number } {
    this.ensureGraph();
    this.jamCompanion!.setLoop(loopId);
    return {
      loopId: this.jamCompanion!.getActiveLoopId(),
      bpm: this.jamCompanion!.getBpm(),
    };
  }

  setJamBpm(bpm: number): number {
    this.ensureGraph();
    this.jamCompanion!.setBpm(bpm);
    return this.jamCompanion!.getBpm();
  }

  async toggleJam(): Promise<boolean> {
    if (!this.unlocked) {
      await this.unlock();
    }
    this.ensureGraph();
    return this.jamCompanion!.toggle();
  }

  stopJam(): void {
    this.jamCompanion?.stop();
  }

  isJamPlaying(): boolean {
    return this.jamCompanion?.isPlaying() ?? false;
  }

  onJamStep(listener: (step: number) => void): () => void {
    this.ensureGraph();
    return this.jamCompanion!.onStep(listener);
  }

  async loadSoundFont(fileName: string, buffer: ArrayBuffer): Promise<SoundFontMetadata> {
    return this.soundFonts.loadFromArrayBuffer(fileName, buffer);
  }

  dispose(): void {
    this.releaseAllNotes();
    this.jamCompanion?.dispose();
    this.frankenSynth?.dispose();
    this.auxSynth?.dispose();
    this.standardSynth?.dispose();
    this.fmSynth?.dispose();
    this.sf2Sampler?.dispose();
    this.fxSynth?.dispose();
    this.fxNoise?.dispose();
    this.drumBank?.dispose();
    this.presetFilter?.dispose();
    this.fxRack?.dispose();
    this.insertDistortion?.dispose();
    this.insertChorus?.dispose();
    this.insertCrusher?.dispose();
    this.insertAutoWah?.dispose();
    this.masterGain?.dispose();
    this.spectrumAnalyser?.dispose();
    this.waveformAnalyser?.dispose();
    this.masterLimiter?.dispose();

    this.jamCompanion = null;
    this.frankenSynth = null;
    this.auxSynth = null;
    this.standardSynth = null;
    this.fmSynth = null;
    this.sf2Sampler = null;
    this.fxSynth = null;
    this.fxNoise = null;
    this.drumBank = null;
    this.presetFilter = null;
    this.fxRack = null;
    this.insertDistortion = null;
    this.insertChorus = null;
    this.insertCrusher = null;
    this.insertAutoWah = null;
    this.masterGain = null;
    this.spectrumAnalyser = null;
    this.waveformAnalyser = null;
    this.mediaStreamDest = null;
    this.masterLimiter = null;
    this.unlocked = false;
  }

  private ensureGraph(): void {
    if (this.masterLimiter) return;

    // Mandatory hearing protection: hard limiter at -1 dBFS right before Tone destination
    this.masterLimiter = new Tone.Limiter(-1).toDestination();
    this.spectrumAnalyser = new Tone.Analyser('fft', 32);
    this.waveformAnalyser = new Tone.Analyser('waveform', 256);
    this.masterLimiter.connect(this.spectrumAnalyser);
    this.masterLimiter.connect(this.waveformAnalyser);

    const rawCtx = Tone.getContext().rawContext;
    if ('createMediaStreamDestination' in rawCtx) {
      this.mediaStreamDest = (rawCtx as AudioContext).createMediaStreamDestination();
      this.masterLimiter.connect(this.mediaStreamDest);
    }

    this.insertAutoWah = new Tone.AutoWah({ baseFrequency: 180, octaves: 4, sensitivity: -12, wet: 0 }).connect(
      this.masterLimiter
    );
    this.insertCrusher = new Tone.BitCrusher(8).connect(this.insertAutoWah);
    this.insertCrusher.wet.value = 0;
    this.insertChorus = new Tone.Chorus({ frequency: 1.8, depth: 0.6, wet: 0 })
      .start()
      .connect(this.insertCrusher);
    this.insertDistortion = new Tone.Distortion({ distortion: 0.5, oversample: '2x', wet: 0 }).connect(
      this.insertChorus
    );

    this.masterGain = new Tone.Gain(this.masterVolume).connect(this.insertDistortion);
    this.fxRack = new FxRack();
    this.fxRack.output.connect(this.masterGain);

    this.frankenSynth = new FrankenSynthEngine(this.pendingFrankenPatch ?? undefined);
    this.frankenSynth.output.connect(this.masterGain);
    if (this.pendingCustomSample) {
      this.frankenSynth.setCustomSampleBuffer(this.pendingCustomSample);
    }

    this.auxSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.008, decay: 0.35, sustain: 0.35, release: 0.4 },
      volume: -9,
    }).connect(this.masterGain);
    this.auxSynth.maxPolyphony = 12;

    this.presetFilter = new Tone.Filter({
      type: 'lowpass',
      frequency: 12000,
      rolloff: -12,
    }).connect(this.fxRack.input);

    this.standardSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.3, sustain: 0.5, release: 0.5 },
    });
    this.standardSynth.maxPolyphony = 12;
    this.standardSynth.connect(this.presetFilter);

    this.fmSynth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3,
      modulationIndex: 10,
      envelope: { attack: 0.005, decay: 0.5, sustain: 0.2, release: 0.8 },
    });
    this.fmSynth.maxPolyphony = 10;
    this.fmSynth.connect(this.presetFilter);

    this.drumBank = createDrumVoiceBank();
    this.drumBank.output.connect(this.fxRack.input);

    this.fxSynth = new Tone.Synth({
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.005, decay: 0.25, sustain: 0.5, release: 0.2 },
      volume: -8,
    }).connect(this.masterGain);

    this.fxNoise = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.004, decay: 0.25, sustain: 0.1 },
      volume: -10,
    }).connect(this.masterGain);

    this.jamCompanion = new JamCompanion();
    this.jamCompanion.output.connect(this.masterGain);

    this.applyActivePresetToGraph();
  }

  private applyActivePresetToGraph(): void {
    if (!this.presetFilter || !this.standardSynth || !this.fmSynth) return;

    const preset = this.activePreset;
    if (preset.engine === 'standard' && preset.standardConfig) {
      const cfg = preset.standardConfig;
      this.standardSynth.set({
        oscillator: { type: cfg.oscillatorType } as never,
        envelope: cfg.envelope,
        volume: cfg.volumeDb,
        detune: this.pitchBend * 200,
      });
      this.presetFilter.frequency.rampTo(cfg.filterCutoffHz ?? 14000, 0.02);
    } else if (preset.engine === 'fm' && preset.fmConfig) {
      const cfg = preset.fmConfig;
      this.fmSynth.set({
        harmonicity: cfg.harmonicity,
        modulationIndex: cfg.modulationIndex + this.modWheel * 14,
        oscillator: { type: cfg.oscillatorType } as never,
        modulation: { type: cfg.modulationType } as never,
        envelope: cfg.envelope,
        modulationEnvelope: cfg.modulationEnvelope,
        volume: cfg.volumeDb,
        detune: this.pitchBend * 200,
      });
      this.presetFilter.frequency.rampTo(16000, 0.02);
    }
  }

  private triggerDrumNote(midiNote: number, velocity: number): void {
    if (!this.drumBank) return;
    const pads = this.activePreset.drumPads ?? [];
    const exact = pads.find((p) => p.note === midiNote);
    const fallbackPad: DrumPadSpec | undefined =
      exact ?? pads[((midiNote % pads.length) + pads.length) % Math.max(1, pads.length)];
    if (!fallbackPad) return;

    const now = Tone.now();
    switch (fallbackPad.kind) {
      case 'kick':
        this.drumBank.kick.triggerAttackRelease('C1', '8n', now, velocity);
        break;
      case 'snare':
        this.drumBank.snare.triggerAttackRelease('16n', now, velocity);
        break;
      case 'hihatClosed':
        this.drumBank.hihatClosed.triggerAttackRelease('32n', now, velocity * 0.85);
        break;
      case 'hihatOpen':
        this.drumBank.hihatOpen.triggerAttackRelease('8n', now, velocity * 0.85);
        break;
      case 'tomLow':
        this.drumBank.tomLow.triggerAttackRelease('G1', '8n', now, velocity);
        break;
      case 'tomHigh':
        this.drumBank.tomHigh.triggerAttackRelease('D2', '8n', now, velocity);
        break;
      case 'crash':
        this.drumBank.crash.triggerAttackRelease('2n', now, velocity * 0.9);
        break;
      case 'ride':
        this.drumBank.ride.triggerAttackRelease('4n', now, velocity * 0.8);
        break;
    }
  }
}
