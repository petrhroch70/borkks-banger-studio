import * as Tone from 'tone';
import type { OneShotFxKind } from '../../assets/sounds/oneShotFx';
import { FrankenSynthEngine } from '../frankensound/FrankenSynthEngine';
import type { FrankenPatch } from '../frankensound/types';
import { FxRack } from './FxRack';
import { HdSampleEngine } from './HdSampleEngine';
import { JamCompanion, STARTER_JAM_LOOPS } from './JamCompanion';
import { playCleanOneShotFx } from './OneShotFxSynth';
import { PresetRegistry } from './PresetRegistry';
import { BasicSoundFontLoader } from './SoundFontLoader';
import type {
  AudioPresetDefinition,
  DrumPadSpec,
  FxModuleId,
  FxRackState,
  JamLoopDefinition,
  RealDrumKitFolder,
  SoundFontMetadata,
} from './types';

function midiToFrequency(note: number): number {
  return Tone.Frequency(note, 'midi').toFrequency();
}

interface DrumVoiceBank {
  kick: Tone.MembraneSynth;
  sub808: Tone.MembraneSynth;
  snareBody: Tone.MembraneSynth;
  snareNoise: Tone.NoiseSynth;
  snareFilter: Tone.Filter;
  hihatClosed: Tone.NoiseSynth;
  hihatOpen: Tone.NoiseSynth;
  hatFilter: Tone.Filter;
  tomLow: Tone.MembraneSynth;
  tomHigh: Tone.MembraneSynth;
  crashNoise: Tone.NoiseSynth;
  crashTone: Tone.FMSynth;
  crashFilter: Tone.Filter;
  rideTone: Tone.FMSynth;
  output: Tone.Gain;
  dispose: () => void;
}

/**
 * Clean, studio-grade synthesized drum voice bank (click-free highpass noise cymbals +
 * 2-layer snare body+snap + punchy sub/rock kick). Routed before Tone.Limiter(-1).
 */
function createDrumVoiceBank(): DrumVoiceBank {
  const output = new Tone.Gain(1.35);

  const kick = new Tone.MembraneSynth({
    pitchDecay: 0.045,
    octaves: 5.5,
    envelope: { attack: 0.005, decay: 0.28, sustain: 0, release: 0.12 },
    volume: -2,
  }).connect(output);

  const sub808 = new Tone.MembraneSynth({
    pitchDecay: 0.08,
    octaves: 4,
    envelope: { attack: 0.008, decay: 0.65, sustain: 0.08, release: 0.3 },
    volume: -3,
  }).connect(output);

  const snareBody = new Tone.MembraneSynth({
    pitchDecay: 0.025,
    octaves: 2,
    envelope: { attack: 0.004, decay: 0.12, sustain: 0, release: 0.08 },
    volume: -6,
  }).connect(output);

  const snareFilter = new Tone.Filter({ type: 'bandpass', frequency: 2200, Q: 0.9 }).connect(output);
  const snareNoise = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.004, decay: 0.16, sustain: 0, release: 0.06 },
    volume: -7,
  }).connect(snareFilter);

  const hatFilter = new Tone.Filter({ type: 'highpass', frequency: 7200 }).connect(output);
  const hihatClosed = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.003, decay: 0.045, sustain: 0, release: 0.02 },
    volume: -12,
  }).connect(hatFilter);

  const hihatOpen = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.004, decay: 0.28, sustain: 0, release: 0.12 },
    volume: -11,
  }).connect(hatFilter);

  const tomLow = new Tone.MembraneSynth({
    pitchDecay: 0.055,
    octaves: 2.8,
    envelope: { attack: 0.005, decay: 0.32, sustain: 0, release: 0.12 },
    volume: -4,
  }).connect(output);

  const tomHigh = new Tone.MembraneSynth({
    pitchDecay: 0.045,
    octaves: 2.6,
    envelope: { attack: 0.005, decay: 0.24, sustain: 0, release: 0.1 },
    volume: -4,
  }).connect(output);

  const crashFilter = new Tone.Filter({ type: 'highpass', frequency: 4800 }).connect(output);
  const crashNoise = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.008, decay: 0.85, sustain: 0, release: 0.45 },
    volume: -11,
  }).connect(crashFilter);
  const crashTone = new Tone.FMSynth({
    harmonicity: 5.4,
    modulationIndex: 14,
    envelope: { attack: 0.006, decay: 0.55, sustain: 0, release: 0.35 },
    volume: -18,
  }).connect(crashFilter);

  const rideTone = new Tone.FMSynth({
    harmonicity: 6.1,
    modulationIndex: 10,
    envelope: { attack: 0.004, decay: 0.42, sustain: 0, release: 0.25 },
    volume: -15,
  }).connect(crashFilter);

  return {
    kick,
    sub808,
    snareBody,
    snareNoise,
    snareFilter,
    hihatClosed,
    hihatOpen,
    hatFilter,
    tomLow,
    tomHigh,
    crashNoise,
    crashTone,
    crashFilter,
    rideTone,
    output,
    dispose() {
      kick.dispose();
      sub808.dispose();
      snareBody.dispose();
      snareNoise.dispose();
      snareFilter.dispose();
      hihatClosed.dispose();
      hihatOpen.dispose();
      hatFilter.dispose();
      tomLow.dispose();
      tomHigh.dispose();
      crashNoise.dispose();
      crashTone.dispose();
      crashFilter.dispose();
      rideTone.dispose();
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
  readonly hdSamples: HdSampleEngine;

  private masterGain: Tone.Gain | null = null;
  private insertDistortion: Tone.Distortion | null = null;
  private insertChorus: Tone.Chorus | null = null;
  private insertCrusher: Tone.BitCrusher | null = null;
  private insertAutoWah: Tone.AutoWah | null = null;
  private insertPhaser: Tone.Phaser | null = null;
  private insertTremolo: Tone.Tremolo | null = null;
  private insertEqLow: Tone.Filter | null = null;
  private insertEqMid: Tone.Filter | null = null;
  private insertEqHigh: Tone.Filter | null = null;
  private insertChainConnected = false;
  private activeInsertIds = new Set<string>();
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
  private userAudioSamplers = new Map<string, { name: string; sampler: Tone.Sampler }>();
  private fxSynth: Tone.Synth | null = null;
  private drumBank: DrumVoiceBank | null = null;

  private unlocked = false;
  private contextConfigured = false;
  private playVoiceMode: 'preset' | 'franken' | 'sf2' = 'preset';
  private activePreset: AudioPresetDefinition;
  private pendingFrankenPatch: FrankenPatch | null = null;
  private pendingCustomSample: AudioBuffer | null = null;
  private masterVolume = 1.0;
  private concertPitchHz = 440;
  private pitchBend = 0; // -1..+1 (±2 semitones)
  private modWheel = 0; // 0..1
  private sustainDown = false;

  private heldNotes = new Set<number>();
  private sustainedNotes = new Set<number>();

  constructor(presets: PresetRegistry = new PresetRegistry()) {
    this.presets = presets;
    this.soundFonts = new BasicSoundFontLoader();
    this.hdSamples = new HdSampleEngine();
    this.activePreset = this.presets.getDefault();
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  /** Must be called from a user gesture (click / keydown) to unlock Web Audio safely. */
  async unlock(): Promise<boolean> {
    if (!this.contextConfigured) {
      this.contextConfigured = true;
      try {
        // Use 'balanced' buffer size (~12-18ms) instead of aggressive 128-sample 'interactive'
        // to eliminate audio buffer underrun crackles on Windows laptops & browser tabs!
        Tone.setContext(new Tone.Context({ latencyHint: 'balanced', lookAhead: 0.04 }));
      } catch {
        // Ignore if context already started
      }
    }
    await Tone.start();
    if (Tone.getContext().state !== 'running') {
      await Tone.getContext().resume();
    }
    this.ensureGraph();
    this.unlocked = Tone.getContext().state === 'running';
    if (this.unlocked) {
      // Preload active HD instrument first so audio thread stays calm & crackle-free, then real drums
      if (this.activePreset.engine === 'hd-sample' && this.activePreset.hdSampleConfig) {
        void this.hdSamples
          .ensureLoaded(this.activePreset.id, this.activePreset.hdSampleConfig)
          .then(() => {
            void this.hdSamples.loadRealDrums();
          });
      } else {
        void this.hdSamples.loadRealDrums();
        void this.hdSamples.ensureInstrumentKeyLoaded('acoustic_grand_piano', 'hd-splendid-grand');
      }
    }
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

  /** Import any user audio sample (.wav/.mp3/.ogg/.flac/.m4a) into the permanent playable sound bank! */
  async importUserAudioSample(
    fileName: string,
    arrayBuffer: ArrayBuffer
  ): Promise<{ id: string; name: string } | null> {
    if (!this.unlocked) {
      await this.unlock();
    }
    this.ensureGraph();
    if (!this.fxRack) return null;
    try {
      const ctx = Tone.getContext();
      const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
      const cleanName = fileName.replace(/\.(wav|mp3|ogg|flac|m4a|webm)$/i, '').slice(0, 32) || 'User Sample';
      const id = `user-smp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const toneBuf = new Tone.ToneAudioBuffer(decoded);
      const sampler = new Tone.Sampler({
        urls: { C4: toneBuf },
        release: 0.35,
        volume: 1,
      }).connect(this.fxRack.input);
      this.userAudioSamplers.set(id, { name: cleanName, sampler });

      this.presets.register({
        id,
        name: `★ ${cleanName}`,
        subtitleKey: 'soundhub.userSampleSub',
        category: 'piano-keys',
        tags: ['Ambient', 'Game OST'],
        engine: 'hd-sample',
        isHdSample: true,
        accentColor: '#22d3ee',
      });
      return { id, name: cleanName };
    } catch {
      return null;
    }
  }

  getUserImportedSamples(): Array<{ id: string; name: string }> {
    return Array.from(this.userAudioSamplers.entries()).map(([id, entry]) => ({
      id,
      name: entry.name,
    }));
  }

  /**
   * Triggers a real HD instrument, real drum kit, Frankensound patch, or user sample
   * for any Studio track so Studio loops play with 100% genuine realistic sounds!
   */
  triggerTrackInstrumentNote(
    instrumentId: string,
    midiNote: number,
    velocity01: number,
    durationSec: number
  ): boolean {
    if (!this.unlocked) return false;
    this.ensureGraph();
    const vel = Math.max(0.06, Math.min(1, velocity01));

    if (instrumentId === 'franken-active') {
      const franken = this.ensureFrankenSynth();
      if (franken) {
        franken.noteOn(midiNote, vel);
        window.setTimeout(() => franken.noteOff(midiNote), Math.max(70, durationSec * 1000));
        return true;
      }
    }

    const userSmp = this.userAudioSamplers.get(instrumentId);
    if (userSmp) {
      userSmp.sampler.triggerAttackRelease(
        midiToFrequency(midiNote),
        Math.max(0.08, durationSec),
        Tone.now(),
        vel
      );
      return true;
    }

    const preset = this.presets.getById(instrumentId);
    if (!preset) return false;

    if (preset.engine === 'drums') {
      const folder = preset.drumKitFolder ?? 'lm2';
      void this.hdSamples.loadRealDrumKit(folder);
      const kind: DrumPadSpec['kind'] | 'sub808' =
        midiNote <= 36
          ? 'kick'
          : midiNote <= 40
            ? 'snare'
            : midiNote === 42
              ? 'hihatClosed'
              : midiNote === 46
                ? 'hihatOpen'
                : midiNote <= 45
                  ? 'tomLow'
                  : midiNote <= 48
                    ? 'tomHigh'
                    : midiNote === 49
                      ? 'crash'
                      : 'ride';
      this.triggerDrumPadKind(kind, vel, folder);
      return true;
    }

    if (preset.engine === 'hd-sample' && preset.hdSampleConfig) {
      const cfg = preset.hdSampleConfig;
      if (this.hdSamples.noteOn(preset.id, cfg, midiNote, vel, 0)) {
        window.setTimeout(
          () => this.hdSamples.noteOff(cfg, midiNote, 0),
          Math.max(80, durationSec * 1000)
        );
        return true;
      }
      // Trigger async decode so next loop bar plays the real HD sample immediately
      void this.hdSamples.ensureLoaded(preset.id, cfg);
    }

    return false;
  }

  /** Preload an HD preset or real drum kit by instrument ID (used when switching tracks in Studio). */
  preloadInstrumentById(instrumentId: string): void {
    if (!this.unlocked) return;
    this.ensureGraph();
    const preset = this.presets.getById(instrumentId);
    if (!preset) return;
    if (preset.engine === 'hd-sample' && preset.hdSampleConfig) {
      void this.hdSamples.ensureLoaded(preset.id, preset.hdSampleConfig);
    } else if (preset.engine === 'drums' && preset.drumKitFolder) {
      void this.hdSamples.loadRealDrumKit(preset.drumKitFolder);
    }
  }

  /** Returns semitone tuning offset relative to A4=440Hz (e.g. -0.3176 for 432Hz). */
  private getConcertPitchSemitones(): number {
    if (this.concertPitchHz === 440) return 0;
    return 12 * Math.log2(this.concertPitchHz / 440);
  }

  setConcertPitchHz(hz: number): void {
    const safe = Math.max(415, Math.min(466, Math.round(hz)));
    this.concertPitchHz = safe;
    const totalCents = (this.pitchBend * 2 + this.getConcertPitchSemitones()) * 100;
    this.standardSynth?.set({ detune: totalCents });
    this.fmSynth?.set({ detune: totalCents });
  }

  getConcertPitchHz(): number {
    return this.concertPitchHz;
  }

  isAudioOutputSelectionSupported(): boolean {
    const raw = Tone.getContext().rawContext as AudioContext & { setSinkId?: (id: string) => Promise<void> };
    return Boolean(raw && typeof raw.setSinkId === 'function');
  }

  async setAudioOutputDevice(sinkId: string): Promise<boolean> {
    const raw = Tone.getContext().rawContext as AudioContext & { setSinkId?: (id: string) => Promise<void> };
    if (!raw || typeof raw.setSinkId !== 'function') return false;
    try {
      await raw.setSinkId(sinkId || '');
      return true;
    } catch {
      return false;
    }
  }

  /** Emergency All-Notes-Off & Transport Stop (Audio/MIDI Panic). */
  panicSilenceAll(): void {
    this.sustainDown = false;
    this.releaseAllNotes();
    this.stopJam();
  }

  /** Plays a clean Salamander Concert Grand C4 test note to verify selected audio output. */
  async playAudioTestTone(): Promise<void> {
    if (!this.unlocked) {
      await this.unlock();
    }
    this.playAuxNote(60, 0.75, 0.82);
  }
  /** Plays a short crisp pulse for the Tap Latency Calibration Wizard. */
  playCalibrationPulse(): void {
    if (!this.unlocked) return;
    this.ensureGraph();
    if (!this.fxSynth && this.masterGain) {
      this.fxSynth = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.005, decay: 0.12, sustain: 0, release: 0.08 },
        volume: -8,
      }).connect(this.masterGain);
    }
    this.fxSynth?.triggerAttackRelease('C6', '32n', Tone.now(), 0.75);
  }

  /** Synthesizes one of 20 clean, click-free procedural One-Shot FX before Tone.Limiter(-1). */
  triggerOneShotFx(kind: OneShotFxKind): void {
    if (!this.unlocked) return;
    this.ensureGraph();
    if (!this.masterGain) return;
    playCleanOneShotFx(kind, this.masterGain);
  }

  /**
   * Direct drum pad trigger (independent of active keyboard preset) for finger-drumming
   * and Learn arcade drum groove accompaniment.
   */
  triggerDrumPadKind(
    kind: DrumPadSpec['kind'] | 'sub808',
    velocity = 0.88,
    kitFolder: RealDrumKitFolder = 'lm2'
  ): void {
    if (!this.unlocked) return;
    this.ensureGraph();
    const vel = Math.max(0.1, Math.min(1, velocity));
    // Prefer real bundled studio drum samples (LM-2 / TR-808 / Casio-RZ1 / MFB-512 / CR-8000)!
    if (this.hdSamples.triggerRealDrum(kind, vel, kitFolder)) {
      return;
    }
    const drumBank = this.ensureDrumBank();
    if (!drumBank) return;
    const now = Tone.now();

    switch (kind) {
      case 'kick':
        drumBank.kick.triggerAttackRelease('C1', '8n', now, vel);
        break;
      case 'sub808':
        drumBank.sub808.triggerAttackRelease('E1', '4n', now, vel);
        break;
      case 'snare':
        drumBank.snareBody.triggerAttackRelease('E3', '16n', now, vel * 0.85);
        drumBank.snareNoise.triggerAttackRelease('16n', now, vel);
        break;
      case 'hihatClosed':
        drumBank.hihatClosed.triggerAttackRelease('32n', now, vel * 0.85);
        break;
      case 'hihatOpen':
        drumBank.hihatOpen.triggerAttackRelease('8n', now, vel * 0.85);
        break;
      case 'tomLow':
        drumBank.tomLow.triggerAttackRelease('G1', '8n', now, vel);
        break;
      case 'tomHigh':
        drumBank.tomHigh.triggerAttackRelease('D2', '8n', now, vel);
        break;
      case 'crash':
        drumBank.crashNoise.triggerAttackRelease('2n', now, vel * 0.85);
        drumBank.crashTone.triggerAttackRelease('C5', '4n', now, vel * 0.45);
        break;
      case 'ride':
        drumBank.rideTone.triggerAttackRelease('G5', '8n', now, vel * 0.7);
        drumBank.hihatClosed.triggerAttackRelease('16n', now, vel * 0.4);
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

  /** Preload HD instruments & real drums for a Studio project and return an offline sample provider. */
  async prepareOfflineSampleProvider(instrumentIds: string[]): Promise<{
    getNoteBuffer: (
      instrumentId: string,
      midiNote: number
    ) => { buffer: AudioBuffer; playbackRate: number; gainScale: number; releaseSec: number } | null;
    getDrumBuffer: (instrumentId: string, midiNote: number) => AudioBuffer | null;
  }> {
    if (!this.unlocked) {
      await this.unlock();
    }
    await this.hdSamples.loadRealDrums();
    const uniqueIds = Array.from(new Set(instrumentIds));
    await Promise.all(
      uniqueIds.map(async (id) => {
        const preset = this.presets.getById(id);
        if (!preset) return;
        if (preset.engine === 'hd-sample' && preset.hdSampleConfig) {
          await this.hdSamples.ensureLoaded(preset.id, preset.hdSampleConfig);
        } else if (preset.engine === 'drums' && preset.drumKitFolder) {
          await this.hdSamples.loadRealDrumKit(preset.drumKitFolder);
        }
      })
    );

    const resolveKey = (instrumentId: string): string | null => {
      const preset = this.presets.getById(instrumentId);
      if (!preset?.hdSampleConfig) return null;
      const cfg = preset.hdSampleConfig;
      if (cfg.provider === 'splendid-piano') return 'acoustic_grand_piano';
      if (cfg.provider === 'electric-piano') {
        if (cfg.instrument === 'CP80') return 'electric_grand_piano';
        if (cfg.instrument === 'WurlitzerEP200') return 'electric_piano_1';
        return 'electric_piano_2';
      }
      if (cfg.provider === 'mellotron') {
        if (cfg.instrument.includes('CHOIR')) return 'choir_aahs';
        if (cfg.instrument.includes('FLUTE')) return 'flute';
        return 'string_ensemble_1';
      }
      return cfg.instrument;
    };

    return {
      getNoteBuffer: (instrumentId, midiNote) => {
        const key = resolveKey(instrumentId);
        if (!key) return null;
        const bank = this.hdSamples.getDecodedBank(key);
        if (!bank || bank.midiKeys.length === 0) return null;
        let closest = bank.midiKeys[0]!;
        let bestDist = Math.abs(midiNote - closest);
        for (let i = 1; i < bank.midiKeys.length; i += 1) {
          const cand = bank.midiKeys[i]!;
          const dist = Math.abs(midiNote - cand);
          if (dist < bestDist) {
            closest = cand;
            bestDist = dist;
          }
        }
        const buffer = bank.buffers.get(closest);
        if (!buffer) return null;
        return {
          buffer,
          playbackRate: Math.pow(2, (midiNote - closest) / 12),
          gainScale: bank.gainScale,
          releaseSec: bank.isLongDecay ? 0.55 : bank.isPiano ? 0.35 : 0.18,
        };
      },
      getDrumBuffer: (instrumentId, midiNote) => {
        const preset = this.presets.getById(instrumentId);
        const kit = preset?.drumKitFolder ?? 'lm2';
        const kind: DrumPadSpec['kind'] | 'sub808' =
          midiNote <= 36 ? 'kick' : midiNote <= 40 ? 'snare' : midiNote <= 44 ? 'hihatClosed' : 'crash';
        return this.hdSamples.getRealDrumBuffer(kind, kit);
      },
    };
  }

  /** Play a short auxiliary accompaniment note (used by Learn mode auto-hand / preview) using real Salamander Grand! */
  playAuxNote(midiNote: number, durationSec: number, velocity = 0.65): void {
    if (!this.unlocked) return;
    this.ensureGraph();
    // Always use genuine Yamaha C5 Salamander Concert Grand for Learn demos & auto-hand!
    if (this.hdSamples.triggerKeyNoteDuration('acoustic_grand_piano', midiNote, velocity, durationSec)) {
      return;
    }
    void this.hdSamples.ensureInstrumentKeyLoaded('acoustic_grand_piano', 'hd-splendid-grand').then((ok) => {
      if (ok) {
        this.hdSamples.triggerKeyNoteDuration('acoustic_grand_piano', midiNote, velocity, durationSec);
      }
    });
  }

  /** Lazily build and route WAM2 insert FX chain ONLY when user actively enables a WAM2 plugin (True-Bypass otherwise). */
  private ensureInsertChainRouted(needed: boolean): void {
    if (!this.masterGain || !this.masterLimiter) return;
    if (needed === this.insertChainConnected) return;

    try {
      this.masterGain.disconnect();
    } catch {
      // ignore
    }

    if (!needed) {
      // Pure audiophile wire: masterGain -> Tone.Limiter(-1) (zero phase/comb coloration!)
      this.masterGain.connect(this.masterLimiter);
      this.insertChainConnected = false;
      return;
    }

    if (!this.insertEqHigh) {
      this.insertEqHigh = new Tone.Filter({ type: 'highshelf', frequency: 3200, gain: 0 }).connect(
        this.masterLimiter
      );
      this.insertEqMid = new Tone.Filter({ type: 'peaking', frequency: 1000, Q: 0.9, gain: 0 }).connect(
        this.insertEqHigh
      );
      this.insertEqLow = new Tone.Filter({ type: 'lowshelf', frequency: 240, gain: 0 }).connect(
        this.insertEqMid
      );
      this.insertTremolo = new Tone.Tremolo({ frequency: 4, depth: 0.7, wet: 0 })
        .start()
        .connect(this.insertEqLow);
      this.insertPhaser = new Tone.Phaser({ frequency: 1.2, octaves: 3, baseFrequency: 350, wet: 0 }).connect(
        this.insertTremolo
      );
      this.insertAutoWah = new Tone.AutoWah({ baseFrequency: 180, octaves: 4, sensitivity: -12, wet: 0 }).connect(
        this.insertPhaser
      );
      this.insertCrusher = new Tone.BitCrusher(8).connect(this.insertAutoWah);
      this.insertCrusher.wet.value = 0;
      this.insertChorus = new Tone.Chorus({ frequency: 1.8, depth: 0.6, wet: 0 })
        .start()
        .connect(this.insertCrusher);
      this.insertDistortion = new Tone.Distortion({ distortion: 0.5, oversample: '2x', wet: 0 }).connect(
        this.insertChorus
      );
    }

    this.masterGain.connect(this.insertDistortion!);
    this.insertChainConnected = true;
  }

  /** Apply live WAM2 insert plugin DSP parameters before Tone.Limiter(-1). */
  applyWam2InsertParams(
    descriptorId: string,
    params: ReadonlyArray<{ id: string; value: number }>,
    bypassed: boolean
  ): void {
    if (!this.unlocked) return;
    this.ensureGraph();
    if (bypassed) {
      this.activeInsertIds.delete(descriptorId);
    } else {
      this.activeInsertIds.add(descriptorId);
    }
    this.ensureInsertChainRouted(this.activeInsertIds.size > 0);
    if (!this.insertChainConnected) return;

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
      case 'wam2-vintage-phaser':
        if (this.insertPhaser) {
          this.insertPhaser.frequency.value = 0.25 + get('rate', 0.4) * 5.5;
          this.insertPhaser.octaves = 1 + get('depth', 0.65) * 4;
          this.insertPhaser.wet.rampTo(wet, 0.02);
        }
        break;
      case 'wam2-stereo-tremolo':
        if (this.insertTremolo) {
          this.insertTremolo.frequency.value = 1 + get('rate', 0.45) * 11;
          this.insertTremolo.depth.value = get('depth', 0.7);
          this.insertTremolo.wet.rampTo(wet, 0.02);
        }
        break;
      case 'wam2-studio-eq3':
        if (this.insertEqLow && this.insertEqMid && this.insertEqHigh) {
          if (bypassed) {
            this.insertEqLow.gain.value = 0;
            this.insertEqMid.gain.value = 0;
            this.insertEqHigh.gain.value = 0;
          } else {
            this.insertEqLow.gain.value = (get('low', 0.5) - 0.5) * 16;
            this.insertEqMid.gain.value = (get('mid', 0.5) - 0.5) * 16;
            this.insertEqHigh.gain.value = (get('high', 0.5) - 0.5) * 16;
          }
        }
        break;
    }
  }

  /** Expose master audio stream (post-limiter) lazily ONLY when recording Banger Reels video. */
  getMasterAudioStream(): MediaStream | null {
    this.ensureGraph();
    if (!this.mediaStreamDest && this.masterLimiter) {
      const rawCtx = Tone.getContext().rawContext;
      if ('createMediaStreamDestination' in rawCtx) {
        this.mediaStreamDest = (rawCtx as AudioContext).createMediaStreamDestination();
        this.masterLimiter.connect(this.mediaStreamDest);
      }
    }
    return this.mediaStreamDest?.stream ?? null;
  }

  /** Returns normalized time-domain waveform samples (-1..+1) lazily for the 60 FPS oscilloscope. */
  getWaveformSamples(): number[] {
    if (!this.unlocked) return [];
    if (!this.waveformAnalyser && this.masterLimiter) {
      this.waveformAnalyser = new Tone.Analyser('waveform', 256);
      this.masterLimiter.connect(this.waveformAnalyser);
    }
    if (!this.waveformAnalyser) return [];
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
      if (next.engine === 'hd-sample' && next.hdSampleConfig) {
        void this.hdSamples.ensureLoaded(next.id, next.hdSampleConfig);
      } else if (next.engine === 'drums' && next.drumKitFolder) {
        void this.hdSamples.loadRealDrumKit(next.drumKitFolder);
      }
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
      this.ensureFrankenSynth()?.noteOn(midiNote, safeVel);
      return;
    }

    if (this.playVoiceMode === 'sf2' && this.sf2Sampler) {
      this.sf2Sampler.triggerAttack(midiToFrequency(midiNote), Tone.now(), safeVel);
      return;
    }

    const userSmp = this.userAudioSamplers.get(this.activePreset.id);
    if (userSmp) {
      userSmp.sampler.triggerAttack(midiToFrequency(midiNote), Tone.now(), safeVel);
      return;
    }

    if (this.activePreset.engine === 'drums') {
      this.triggerDrumNote(midiNote, safeVel);
      return;
    }

    if (this.activePreset.engine === 'hd-sample' && this.activePreset.hdSampleConfig) {
      const presetId = this.activePreset.id;
      const cfg = this.activePreset.hdSampleConfig;
      const totalBend = this.pitchBend * 2 + this.getConcertPitchSemitones();
      if (this.hdSamples.noteOn(presetId, cfg, midiNote, safeVel, totalBend)) {
        return;
      }
      // Never play a cheap synthetic triangle fallback for HD instruments — decode (~50ms) and play the REAL sample!
      void this.hdSamples.ensureLoaded(presetId, cfg).then((ok) => {
        if (!ok || this.activePreset.id !== presetId) return;
        if (this.heldNotes.has(midiNote)) {
          this.hdSamples.noteOn(presetId, cfg, midiNote, safeVel, totalBend);
        } else {
          // Even on a quick first click right after page refresh, play a natural short strike of the real sample!
          this.hdSamples.noteOn(presetId, cfg, midiNote, safeVel, totalBend);
          window.setTimeout(() => this.hdSamples.noteOff(cfg, midiNote, totalBend), 260);
        }
      });
      return;
    }

    const freq = midiToFrequency(midiNote);
    if (this.activePreset.engine === 'fm') {
      this.ensureFallbackSynths();
      this.fmSynth?.triggerAttack(freq, Tone.now(), safeVel);
    } else {
      this.ensureFallbackSynths();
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

    const userSmpOff = this.userAudioSamplers.get(this.activePreset.id);
    if (userSmpOff) {
      userSmpOff.sampler.triggerRelease(midiToFrequency(midiNote), Tone.now());
      return;
    }

    if (this.activePreset.engine === 'hd-sample' && this.activePreset.hdSampleConfig) {
      this.hdSamples.noteOff(this.activePreset.hdSampleConfig, midiNote, this.pitchBend * 2);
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
    this.hdSamples.releaseAll();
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
          if (this.activePreset.engine === 'hd-sample' && this.activePreset.hdSampleConfig) {
            this.hdSamples.noteOff(this.activePreset.hdSampleConfig, note, this.pitchBend * 2);
          }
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
    this.masterVolume = Math.max(0, Math.min(1.5, value01));
    if (this.masterGain) {
      // Scale cleanly up to +6 dB at 100% (and up to +9.5 dB at 150%) before protective Tone.Limiter(-1)
      this.masterGain.gain.rampTo(this.masterVolume * 2.0, 0.03);
    }
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  // --- FX Rack delegation ---

  getFxState(): FxRackState {
    if (!this.fxRack) {
      return {
        filter: { id: 'filter', enabled: false, amount: 0.95, secondary: 0.05 },
        drive: { id: 'drive', enabled: false, amount: 0.45, secondary: 0.65 },
        delay: { id: 'delay', enabled: false, amount: 0.28, secondary: 0.35 },
        reverb: { id: 'reverb', enabled: false, amount: 0.22, secondary: 0.55 },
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
    const jam = this.ensureJamCompanion();
    jam.setLoop(loopId);
    return {
      loopId: jam.getActiveLoopId(),
      bpm: jam.getBpm(),
    };
  }

  setJamBpm(bpm: number): number {
    const jam = this.ensureJamCompanion();
    jam.setBpm(bpm);
    return jam.getBpm();
  }

  async toggleJam(): Promise<boolean> {
    if (!this.unlocked) {
      await this.unlock();
    }
    const jam = this.ensureJamCompanion();
    // Preload real MusyngKite electric pick bass & studio drums so Jam Companion sounds realistic!
    void this.hdSamples.loadRealDrums();
    void this.hdSamples.ensureInstrumentKeyLoaded('electric_bass_pick', 'hd-pick-bass');
    return jam.toggle();
  }

  stopJam(): void {
    this.jamCompanion?.stop();
  }

  isJamPlaying(): boolean {
    return this.jamCompanion?.isPlaying() ?? false;
  }

  onJamStep(listener: (step: number) => void): () => void {
    return this.ensureJamCompanion().onStep(listener);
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
    for (const u of this.userAudioSamplers.values()) {
      u.sampler.releaseAll();
      u.sampler.dispose();
    }
    this.userAudioSamplers.clear();
    this.fxSynth?.dispose();
    this.drumBank?.dispose();
    this.presetFilter?.dispose();
    this.fxRack?.dispose();
    this.insertDistortion?.dispose();
    this.insertChorus?.dispose();
    this.insertCrusher?.dispose();
    this.insertAutoWah?.dispose();
    this.insertPhaser?.dispose();
    this.insertTremolo?.dispose();
    this.insertEqLow?.dispose();
    this.insertEqMid?.dispose();
    this.insertEqHigh?.dispose();
    this.hdSamples.dispose();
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
    this.drumBank = null;
    this.presetFilter = null;
    this.fxRack = null;
    this.insertDistortion = null;
    this.insertChorus = null;
    this.insertCrusher = null;
    this.insertAutoWah = null;
    this.insertPhaser = null;
    this.insertTremolo = null;
    this.insertEqLow = null;
    this.insertEqMid = null;
    this.insertEqHigh = null;
    this.insertChainConnected = false;
    this.activeInsertIds.clear();
    this.masterGain = null;
    this.spectrumAnalyser = null;
    this.waveformAnalyser = null;
    this.mediaStreamDest = null;
    this.masterLimiter = null;
    this.unlocked = false;
  }

  private ensureGraph(): void {
    if (this.masterLimiter) return;

    // Ultra-lightweight, zero-crackle audiophile master path:
    // HdSampleEngine -> True-Bypass FxRack -> masterGain -> Tone.Limiter(-1) -> Destination!
    // Heavy sub-engines (FrankenSynth, JamCompanion, DrumBank, MediaStreamDest, WaveformAnalyser)
    // are instantiated LAZILY only when used so the browser audio thread stays 100% glitch-free!
    this.masterLimiter = new Tone.Limiter(-1).toDestination();
    this.spectrumAnalyser = new Tone.Analyser('fft', 32);
    this.masterLimiter.connect(this.spectrumAnalyser);

    this.masterGain = new Tone.Gain(this.masterVolume * 2.0).connect(this.masterLimiter);
    this.insertChainConnected = false;
    this.fxRack = new FxRack();
    this.fxRack.output.connect(this.masterGain);

    this.hdSamples.attach(this.fxRack.input);
  }

  private ensureFrankenSynth(): FrankenSynthEngine | null {
    this.ensureGraph();
    if (!this.frankenSynth && this.masterGain) {
      this.frankenSynth = new FrankenSynthEngine(this.pendingFrankenPatch ?? undefined);
      this.frankenSynth.output.connect(this.masterGain);
      if (this.pendingCustomSample) {
        this.frankenSynth.setCustomSampleBuffer(this.pendingCustomSample);
      }
    }
    return this.frankenSynth;
  }

  private ensureJamCompanion(): JamCompanion {
    this.ensureGraph();
    if (!this.jamCompanion && this.masterGain) {
      this.jamCompanion = new JamCompanion();
      this.jamCompanion.output.connect(this.masterGain);
      this.jamCompanion.setRealTriggers({
        onDrumHit: (kind, vel) => this.hdSamples.triggerRealDrum(kind, vel, 'lm2'),
        onBassNote: (midi, durSec, vel) =>
          this.hdSamples.triggerKeyNoteDuration('electric_bass_pick', midi, vel, durSec),
      });
    }
    return this.jamCompanion!;
  }

  private ensureDrumBank(): DrumVoiceBank | null {
    this.ensureGraph();
    if (!this.drumBank && this.fxRack) {
      this.drumBank = createDrumVoiceBank();
      this.drumBank.output.connect(this.fxRack.input);
    }
    return this.drumBank;
  }

  private ensureFallbackSynths(): void {
    this.ensureGraph();
    if (this.standardSynth || !this.fxRack) return;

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

    this.applyActivePresetToGraph();
  }

  private applyActivePresetToGraph(): void {
    if (!this.presetFilter || !this.standardSynth || !this.fmSynth) return;

    const preset = this.activePreset;
    if ((preset.engine === 'standard' || preset.engine === 'hd-sample') && preset.standardConfig) {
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
    const pads = this.activePreset.drumPads ?? [];
    const exact = pads.find((p) => p.note === midiNote);
    const fallbackPad: DrumPadSpec | undefined =
      exact ?? pads[((midiNote % pads.length) + pads.length) % Math.max(1, pads.length)];
    if (!fallbackPad) return;
    this.triggerDrumPadKind(fallbackPad.kind, velocity, this.activePreset.drumKitFolder ?? 'lm2');
  }
}
