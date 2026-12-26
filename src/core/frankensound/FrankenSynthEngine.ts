import * as Tone from 'tone';
import { getDefaultPatchForChassis } from './factoryPatches';
import type { ChipArpChord, FrankenPatch, StitchLayerASource } from './types';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function expMap(v01: number, min: number, max: number): number {
  return min * Math.pow(max / min, clamp01(v01));
}

function midiToFreq(note: number): number {
  return Tone.Frequency(note, 'midi').toFrequency();
}

const CHIP_CHORD_OFFSETS: Readonly<Record<ChipArpChord, readonly number[]>> = {
  off: [0],
  minor: [0, 3, 7],
  major: [0, 4, 7],
  power: [0, 7, 12],
  dim: [0, 3, 6],
};

/**
 * Modular Tone.js DSP engine powering all 5 Frankensound Lab chassis:
 * MUG-61, POLY-84, IRON-FX, CHIP-8, and STITCH.
 * Routed exclusively into AudioEngine's master bus BEFORE Tone.Limiter(-1).
 */
export class FrankenSynthEngine {
  readonly output: Tone.Gain;

  private patch: FrankenPatch;
  private pitchBendCents = 0;
  private sustainDown = false;
  private heldNotes = new Set<number>();
  private sustainedNotes = new Set<number>();

  // Core voice instruments (cleanly disposed on dispose())
  private primarySynth: Tone.PolySynth<Tone.Synth>;
  private subSynth: Tone.PolySynth<Tone.Synth>;
  private fmSynth: Tone.PolySynth<Tone.FMSynth>;
  private noiseBurst: Tone.NoiseSynth;
  private customSampler: Tone.Sampler | null = null;
  private hasCustomSample = false;

  // Mixing & Modulation
  private layerAGain: Tone.Gain;
  private layerBGain: Tone.Gain;
  private subGain: Tone.Gain;
  private noiseGain: Tone.Gain;
  private preFilterBus: Tone.Gain;

  // Processing chain: Filter -> Distortion -> BitCrusher -> Tremolo(AM/Ring) -> Chorus -> Delay -> Reverb -> Output
  private filter: Tone.Filter;
  private drive: Tone.Distortion;
  private crusher: Tone.BitCrusher;
  private ringMod: Tone.Tremolo;
  private chorus: Tone.Chorus;
  private delay: Tone.PingPongDelay;
  private reverb: Tone.Freeverb;
  private lfo: Tone.LFO;
  private lfoFilterGain: Tone.Gain;
  private ampModGain: Tone.Gain;

  // Arpeggiator & Chiptune tracker timer
  private arpTimer: ReturnType<typeof setInterval> | null = null;
  private arpStepIndex = 0;
  private lastArpNote: number | null = null;

  constructor(initialPatch: FrankenPatch = getDefaultPatchForChassis('mug-61')) {
    this.patch = structuredClone(initialPatch);
    this.output = new Tone.Gain(0.78);

    this.preFilterBus = new Tone.Gain(1);
    this.layerAGain = new Tone.Gain(0.8);
    this.layerBGain = new Tone.Gain(0.8);
    this.subGain = new Tone.Gain(0.4);
    this.noiseGain = new Tone.Gain(0);

    this.primarySynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.02, decay: 0.3, sustain: 0.65, release: 0.3 },
    });
    this.primarySynth.maxPolyphony = 10;

    this.subSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.02, decay: 0.3, sustain: 0.65, release: 0.3 },
    });
    this.subSynth.maxPolyphony = 8;

    this.fmSynth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3,
      modulationIndex: 10,
      envelope: { attack: 0.01, decay: 0.4, sustain: 0.5, release: 0.4 },
    });
    this.fmSynth.maxPolyphony = 8;

    this.noiseBurst = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.002, decay: 0.09, sustain: 0 },
      volume: -14,
    });

    this.primarySynth.connect(this.layerBGain);
    this.fmSynth.connect(this.layerAGain);
    this.subSynth.connect(this.subGain);
    this.noiseBurst.connect(this.noiseGain);

    this.layerAGain.connect(this.preFilterBus);
    this.layerBGain.connect(this.preFilterBus);
    this.subGain.connect(this.preFilterBus);
    this.noiseGain.connect(this.preFilterBus);

    this.filter = new Tone.Filter({
      type: 'lowpass',
      frequency: 4800,
      Q: 2,
      rolloff: -24,
    });
    this.drive = new Tone.Distortion({ distortion: 0.3, oversample: '2x', wet: 0.25 });
    this.crusher = new Tone.BitCrusher(12);
    this.crusher.wet.value = 0;
    this.ringMod = new Tone.Tremolo({ frequency: 24, depth: 0.6, wet: 0 }).start();
    this.chorus = new Tone.Chorus({ frequency: 1.8, delayTime: 3.5, depth: 0.5, wet: 0 }).start();
    this.delay = new Tone.PingPongDelay({ delayTime: '8n', feedback: 0.32, wet: 0.16 });
    this.reverb = new Tone.Freeverb({ roomSize: 0.55, dampening: 4200, wet: 0.22 });
    this.ampModGain = new Tone.Gain(1);

    this.preFilterBus.chain(
      this.filter,
      this.drive,
      this.crusher,
      this.ringMod,
      this.chorus,
      this.delay,
      this.reverb,
      this.ampModGain,
      this.output
    );

    // LFO for STITCH modulation
    this.lfo = new Tone.LFO({ frequency: 2.5, min: -1, max: 1 }).start();
    this.lfoFilterGain = new Tone.Gain(0);
    this.lfo.connect(this.lfoFilterGain);
    this.lfoFilterGain.connect(this.filter.frequency);

    this.applyPatch(this.patch);
  }

  getPatch(): FrankenPatch {
    return structuredClone(this.patch);
  }

  /** Attach a recorded Mic Sampler AudioBuffer for STITCH Layer A ('mic-sample'). */
  setCustomSampleBuffer(buffer: AudioBuffer | null): void {
    if (this.customSampler) {
      this.customSampler.releaseAll();
      this.customSampler.dispose();
      this.customSampler = null;
    }
    this.hasCustomSample = false;

    if (buffer) {
      const toneBuf = new Tone.ToneAudioBuffer(buffer);
      this.customSampler = new Tone.Sampler({
        urls: { C4: toneBuf },
      }).connect(this.layerAGain);
      this.hasCustomSample = true;
    }
  }

  hasCustomSampleLoaded(): boolean {
    return this.hasCustomSample;
  }

  applyPatch(nextPatch: FrankenPatch): void {
    const chassisChanged = this.patch.chassis !== nextPatch.chassis;
    this.patch = structuredClone(nextPatch);
    if (chassisChanged) {
      this.releaseAll();
    }

    const { common, mug61, poly84, ironFx, chip8, stitch } = this.patch.params;

    const attack = expMap(common.attack, 0.003, 1.4);
    const decay = expMap(common.decay, 0.05, 2.2);
    const sustain = clamp01(common.sustain);
    const release = expMap(common.release, 0.04, 3.2);
    const cutoffHz = expMap(common.filterCutoff, 140, 16500);
    const resonanceQ = 0.7 + clamp01(common.filterResonance) * 14;

    this.filter.frequency.rampTo(cutoffHz, 0.025);
    this.filter.Q.rampTo(resonanceQ, 0.025);
    this.drive.distortion = 0.08 + clamp01(common.drive) * 0.92;
    this.drive.wet.rampTo(common.drive > 0.02 ? clamp01(common.drive) : 0, 0.025);
    this.delay.wet.rampTo(clamp01(common.delay) * 0.68, 0.03);
    this.reverb.wet.rampTo(clamp01(common.reverb) * 0.78, 0.03);
    this.output.gain.rampTo(0.25 + clamp01(common.volume) * 0.85, 0.03);

    // Reset chassis-specific FX defaults
    this.crusher.wet.rampTo(0, 0.02);
    this.ringMod.wet.rampTo(0, 0.02);
    this.chorus.wet.rampTo(0, 0.02);
    this.noiseGain.gain.rampTo(0, 0.02);
    this.lfoFilterGain.gain.rampTo(0, 0.03);

    switch (this.patch.chassis) {
      case 'mug-61': {
        this.layerAGain.gain.rampTo(0, 0.02);
        this.layerBGain.gain.rampTo(0.95, 0.02);
        this.subGain.gain.rampTo(clamp01(mug61.subMix) * 0.75, 0.02);

        this.primarySynth.set({
          oscillator: {
            type: mug61.osc1Wave === 'fatsawtooth' ? 'fatsawtooth' : mug61.osc1Wave,
          } as never,
          envelope: { attack, decay, sustain, release },
          portamento: mug61.glide * 0.25,
          detune: this.pitchBendCents + mug61.detune * 28,
          volume: -8,
        });
        this.subSynth.set({
          oscillator: { type: mug61.osc2Wave === 'fatsawtooth' ? 'sawtooth' : mug61.osc2Wave } as never,
          envelope: { attack, decay, sustain, release },
          portamento: mug61.glide * 0.25,
          detune: this.pitchBendCents - mug61.detune * 22,
          volume: -10,
        });
        break;
      }

      case 'poly-84': {
        this.layerAGain.gain.rampTo(0, 0.02);
        this.layerBGain.gain.rampTo(0.9, 0.02);
        this.subGain.gain.rampTo(clamp01(poly84.subMix) * 0.55, 0.02);
        this.chorus.depth = clamp01(poly84.chorusDepth);
        this.chorus.wet.rampTo(clamp01(poly84.chorusDepth) * 0.8, 0.03);

        this.primarySynth.set({
          oscillator: { type: poly84.waveform } as never,
          envelope: { attack, decay, sustain, release },
          portamento: 0,
          detune: this.pitchBendCents,
          volume: -9,
        });
        this.subSynth.set({
          oscillator: { type: 'sine' },
          envelope: { attack, decay, sustain, release },
          portamento: 0,
          detune: this.pitchBendCents,
          volume: -12,
        });
        break;
      }

      case 'iron-fx': {
        this.layerAGain.gain.rampTo(0.95, 0.02);
        this.layerBGain.gain.rampTo(0, 0.02);
        this.subGain.gain.rampTo(0, 0.02);
        this.noiseGain.gain.rampTo(clamp01(ironFx.noiseLevel) * 0.65, 0.02);

        const harm = 0.5 + ironFx.harmonicity * 11.5;
        const modIdx = ironFx.modIndex * 30;
        this.fmSynth.set({
          harmonicity: harm,
          modulationIndex: modIdx,
          oscillator: { type: 'sawtooth' },
          modulation: { type: 'square' },
          envelope: { attack, decay, sustain, release },
          modulationEnvelope: { attack: 0.004, decay: decay * 0.6, sustain: 0.5, release: release * 0.6 },
          detune: this.pitchBendCents,
          volume: -8,
        });

        const bits = Math.max(3, Math.round(16 - ironFx.bitcrushBits * 12));
        this.crusher.bits.value = bits;
        this.crusher.wet.rampTo(ironFx.bitcrushBits > 0.04 ? clamp01(ironFx.bitcrushBits) * 0.85 : 0, 0.02);

        this.ringMod.frequency.rampTo(12 + ironFx.combResonance * 140, 0.03);
        this.ringMod.wet.rampTo(clamp01(ironFx.ringMix) * 0.85, 0.02);
        this.filter.Q.rampTo(resonanceQ + ironFx.combResonance * 8, 0.025);
        break;
      }

      case 'chip-8': {
        this.layerAGain.gain.rampTo(0, 0.02);
        this.layerBGain.gain.rampTo(0.92, 0.02);
        this.subGain.gain.rampTo(clamp01(chip8.triBassMix) * 0.72, 0.02);
        this.noiseGain.gain.rampTo(clamp01(chip8.noiseChannel) * 0.55, 0.02);

        const oscType = chip8.pulseWidth > 0.62 ? 'pulse' : 'square';
        this.primarySynth.set({
          oscillator: { type: oscType } as never,
          envelope: { attack: Math.min(0.06, attack), decay, sustain, release: Math.min(0.45, release) },
          portamento: 0,
          detune: this.pitchBendCents,
          volume: -10,
        });
        this.subSynth.set({
          oscillator: { type: 'triangle' },
          envelope: { attack: 0.005, decay, sustain, release: Math.min(0.4, release) },
          portamento: 0,
          detune: this.pitchBendCents,
          volume: -8,
        });
        break;
      }

      case 'stitch': {
        const mixB = clamp01(stitch.abMix);
        const mixA = 1 - mixB;
        this.layerAGain.gain.rampTo(0.2 + mixA * 0.9, 0.02);
        this.layerBGain.gain.rampTo(0.2 + mixB * 0.9, 0.02);
        this.subGain.gain.rampTo(0, 0.02);

        this.configureStitchLayerA(stitch.layerASource, attack, decay, sustain, release);

        const bOsc =
          stitch.layerBType === 'fuzz-saw'
            ? 'fatsawtooth'
            : stitch.layerBType === 'pwm-square'
              ? 'square'
              : 'triangle';
        this.primarySynth.set({
          oscillator: { type: bOsc } as never,
          envelope: { attack, decay, sustain, release },
          portamento: 0,
          detune: this.pitchBendCents + (stitch.layerBType === 'fuzz-saw' ? 14 : 0),
          volume: -9,
        });

        const lfoHz = expMap(stitch.lfoRate, 0.3, 14);
        this.lfo.frequency.rampTo(lfoHz, 0.03);
        if (stitch.lfoTarget === 'filter') {
          this.lfoFilterGain.gain.rampTo(stitch.lfoDepth * 2800, 0.03);
        } else if (stitch.lfoTarget === 'amp') {
          this.ringMod.frequency.rampTo(lfoHz, 0.03);
          this.ringMod.wet.rampTo(stitch.lfoDepth * 0.75, 0.03);
        } else if (stitch.lfoTarget === 'pitch') {
          this.chorus.frequency.value = lfoHz;
          this.chorus.depth = clamp01(stitch.lfoDepth);
          this.chorus.wet.rampTo(stitch.lfoDepth * 0.85, 0.03);
        }
        break;
      }
    }

    this.syncArpTimer();
  }

  noteOn(midiNote: number, velocity = 0.85): void {
    const safeVel = Math.max(0.08, Math.min(1, velocity));
    this.heldNotes.add(midiNote);
    this.sustainedNotes.delete(midiNote);

    if (this.shouldUseArp()) {
      this.syncArpTimer();
      return;
    }

    this.triggerVoicesAttack(midiNote, safeVel);
  }

  noteOff(midiNote: number): void {
    this.heldNotes.delete(midiNote);

    if (this.sustainDown) {
      this.sustainedNotes.add(midiNote);
      return;
    }

    if (this.shouldUseArp()) {
      if (this.heldNotes.size === 0 && this.sustainedNotes.size === 0) {
        this.stopArpNote();
      }
      return;
    }

    this.triggerVoicesRelease(midiNote);
  }

  setSustain(down: boolean): void {
    if (this.sustainDown === down) return;
    this.sustainDown = down;
    if (!down) {
      for (const note of this.sustainedNotes) {
        if (!this.heldNotes.has(note)) {
          this.triggerVoicesRelease(note);
        }
      }
      this.sustainedNotes.clear();
      if (this.heldNotes.size === 0) {
        this.stopArpNote();
      }
    }
  }

  setPitchBend(value: number): void {
    this.pitchBendCents = Math.max(-1, Math.min(1, value)) * 200;
    this.primarySynth.set({ detune: this.pitchBendCents });
    this.subSynth.set({ detune: this.pitchBendCents });
    this.fmSynth.set({ detune: this.pitchBendCents });
  }

  releaseAll(): void {
    this.heldNotes.clear();
    this.sustainedNotes.clear();
    this.stopArpNote();
    const now = Tone.now();
    this.primarySynth.releaseAll(now);
    this.subSynth.releaseAll(now);
    this.fmSynth.releaseAll(now);
    this.customSampler?.releaseAll(now);
  }

  dispose(): void {
    if (this.arpTimer) {
      clearInterval(this.arpTimer);
      this.arpTimer = null;
    }
    this.releaseAll();
    this.primarySynth.dispose();
    this.subSynth.dispose();
    this.fmSynth.dispose();
    this.noiseBurst.dispose();
    this.customSampler?.dispose();
    this.layerAGain.dispose();
    this.layerBGain.dispose();
    this.subGain.dispose();
    this.noiseGain.dispose();
    this.preFilterBus.dispose();
    this.filter.dispose();
    this.drive.dispose();
    this.crusher.dispose();
    this.ringMod.dispose();
    this.chorus.dispose();
    this.delay.dispose();
    this.reverb.dispose();
    this.lfo.dispose();
    this.lfoFilterGain.dispose();
    this.ampModGain.dispose();
    this.output.dispose();
  }

  private configureStitchLayerA(
    source: StitchLayerASource,
    attack: number,
    decay: number,
    sustain: number,
    release: number
  ): void {
    switch (source) {
      case 'haunted-music-box':
        this.fmSynth.set({
          harmonicity: 5.01,
          modulationIndex: 11,
          oscillator: { type: 'sine' },
          modulation: { type: 'triangle' },
          envelope: { attack: 0.004, decay: 1.1, sustain: 0.08, release: 1.4 },
          volume: -7,
        });
        break;
      case 'voxel-felt-piano':
        this.fmSynth.set({
          harmonicity: 1,
          modulationIndex: 1.4,
          oscillator: { type: 'triangle' },
          modulation: { type: 'sine' },
          envelope: { attack: 0.016, decay: 0.7, sustain: 0.25, release: 1.5 },
          volume: -6,
        });
        break;
      case 'rock-organ':
        this.fmSynth.set({
          harmonicity: 2,
          modulationIndex: 3.8,
          oscillator: { type: 'triangle' },
          modulation: { type: 'sine' },
          envelope: { attack: 0.008, decay: 0.12, sustain: 0.9, release: 0.16 },
          volume: -8,
        });
        break;
      case 'marimba-kalimba':
        this.fmSynth.set({
          harmonicity: 3.9,
          modulationIndex: 3,
          oscillator: { type: 'sine' },
          modulation: { type: 'triangle' },
          envelope: { attack: 0.002, decay: 0.35, sustain: 0.02, release: 0.45 },
          volume: -6,
        });
        break;
      case 'mic-sample':
        this.fmSynth.set({
          harmonicity: 1,
          modulationIndex: 2,
          envelope: { attack, decay, sustain, release },
          volume: -10,
        });
        break;
    }
  }

  private triggerVoicesAttack(midiNote: number, velocity: number): void {
    const now = Tone.now();
    const freq = midiToFreq(midiNote);
    const subFreq = midiToFreq(Math.max(24, midiNote - 12));

    switch (this.patch.chassis) {
      case 'mug-61':
      case 'poly-84':
        this.primarySynth.triggerAttack(freq, now, velocity);
        this.subSynth.triggerAttack(subFreq, now, velocity);
        break;
      case 'iron-fx':
        this.fmSynth.triggerAttack(freq, now, velocity);
        if (this.patch.params.ironFx.noiseLevel > 0.04) {
          this.noiseBurst.triggerAttackRelease('16n', now, velocity * 0.7);
        }
        break;
      case 'chip-8':
        this.primarySynth.triggerAttack(freq, now, velocity);
        this.subSynth.triggerAttack(subFreq, now, velocity);
        if (this.patch.params.chip8.noiseChannel > 0.04) {
          this.noiseBurst.triggerAttackRelease('32n', now, velocity * 0.65);
        }
        break;
      case 'stitch':
        this.primarySynth.triggerAttack(freq, now, velocity);
        if (this.patch.params.stitch.layerASource === 'mic-sample' && this.customSampler) {
          this.customSampler.triggerAttack(freq, now, velocity);
        } else {
          this.fmSynth.triggerAttack(freq, now, velocity);
        }
        break;
    }
  }

  private triggerVoicesRelease(midiNote: number): void {
    const now = Tone.now();
    const freq = midiToFreq(midiNote);
    const subFreq = midiToFreq(Math.max(24, midiNote - 12));
    this.primarySynth.triggerRelease(freq, now);
    this.subSynth.triggerRelease(subFreq, now);
    this.fmSynth.triggerRelease(freq, now);
    this.customSampler?.triggerRelease(freq, now);
  }

  private shouldUseArp(): boolean {
    if (this.patch.chassis === 'poly-84' && this.patch.params.poly84.arpEnabled) return true;
    if (this.patch.chassis === 'chip-8' && this.patch.params.chip8.chipArpChord !== 'off') return true;
    return false;
  }

  private stopArpNote(): void {
    if (this.lastArpNote !== null) {
      this.triggerVoicesRelease(this.lastArpNote);
      this.lastArpNote = null;
    }
  }

  private syncArpTimer(): void {
    if (this.arpTimer) {
      clearInterval(this.arpTimer);
      this.arpTimer = null;
    }
    if (!this.shouldUseArp()) {
      this.stopArpNote();
      return;
    }

    let intervalMs = 125;
    if (this.patch.chassis === 'poly-84') {
      const bpm = Math.max(60, Tone.getTransport().bpm.value || 120);
      const beatMs = 60000 / bpm;
      intervalMs = this.patch.params.poly84.arpRate === '16n' ? beatMs / 4 : beatMs / 2;
    } else if (this.patch.chassis === 'chip-8') {
      // Classic fast tracker arpeggio (35ms .. 110ms)
      intervalMs = Math.round(110 - this.patch.params.chip8.chipArpSpeed * 72);
    }

    this.arpTimer = setInterval(() => {
      const activePool = Array.from(new Set([...this.heldNotes, ...this.sustainedNotes])).sort(
        (a, b) => a - b
      );
      if (activePool.length === 0) {
        this.stopArpNote();
        return;
      }

      let nextNote: number;
      if (this.patch.chassis === 'chip-8') {
        const root = activePool[activePool.length - 1]!;
        const offsets = CHIP_CHORD_OFFSETS[this.patch.params.chip8.chipArpChord];
        const offset = offsets[this.arpStepIndex % offsets.length] ?? 0;
        nextNote = Math.min(108, root + offset);
      } else {
        const mode = this.patch.params.poly84.arpMode;
        if (mode === 'random') {
          nextNote = activePool[Math.floor(Math.random() * activePool.length)]!;
        } else if (mode === 'down') {
          const rev = [...activePool].reverse();
          nextNote = rev[this.arpStepIndex % rev.length]!;
        } else if (mode === 'upDown' && activePool.length > 2) {
          const seq = [...activePool, ...activePool.slice(1, -1).reverse()];
          nextNote = seq[this.arpStepIndex % seq.length]!;
        } else {
          nextNote = activePool[this.arpStepIndex % activePool.length]!;
        }
      }

      this.stopArpNote();
      this.triggerVoicesAttack(nextNote, 0.84);
      this.lastArpNote = nextNote;
      this.arpStepIndex += 1;
    }, Math.max(30, intervalMs));
  }
}
