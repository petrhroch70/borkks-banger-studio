import * as Tone from 'tone';
import type { JamLoopDefinition } from './types';

export const STARTER_JAM_LOOPS: readonly JamLoopDefinition[] = [
  {
    id: 'classic-metal',
    nameKey: 'jamLoops.classic-metal.name',
    descriptionKey: 'jamLoops.classic-metal.desc',
    genre: 'Metal',
    defaultBpm: 140,
  },
  {
    id: 'numetal-groove',
    nameKey: 'jamLoops.numetal-groove.name',
    descriptionKey: 'jamLoops.numetal-groove.desc',
    genre: 'Nu-Metal',
    defaultBpm: 108,
  },
  {
    id: 'grunge-riff',
    nameKey: 'jamLoops.grunge-riff.name',
    descriptionKey: 'jamLoops.grunge-riff.desc',
    genre: 'Grunge',
    defaultBpm: 118,
  },
  {
    id: 'fast-punk',
    nameKey: 'jamLoops.fast-punk.name',
    descriptionKey: 'jamLoops.fast-punk.desc',
    genre: 'Punk',
    defaultBpm: 175,
  },
  {
    id: 'pixel-boss',
    nameKey: 'jamLoops.pixel-boss.name',
    descriptionKey: 'jamLoops.pixel-boss.desc',
    genre: 'Game OST',
    defaultBpm: 155,
  },
  {
    id: 'ambient-voxel',
    nameKey: 'jamLoops.ambient-voxel.name',
    descriptionKey: 'jamLoops.ambient-voxel.desc',
    genre: 'Ambient',
    defaultBpm: 86,
  },
];

interface LoopPattern {
  kickSteps: readonly number[];
  snareSteps: readonly number[];
  hatSteps: readonly number[];
  bassNotes: ReadonlyArray<string | null>;
  bassOsc: 'sawtooth' | 'square' | 'triangle';
}

const LOOP_PATTERNS: Readonly<Record<string, LoopPattern>> = {
  'classic-metal': {
    kickSteps: [0, 2, 3, 6, 8, 10, 11, 14],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    bassNotes: ['E1', null, 'E1', 'E1', null, null, 'G1', null, 'E1', null, 'E1', 'A1', null, null, 'B1', 'G1'],
    bassOsc: 'sawtooth',
  },
  'numetal-groove': {
    kickSteps: [0, 3, 6, 8, 14],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14, 15],
    bassNotes: ['D1', null, null, 'D1', null, null, 'F1', null, 'D1', null, 'Eb1', null, null, null, 'C1', null],
    bassOsc: 'sawtooth',
  },
  'grunge-riff': {
    kickSteps: [0, 6, 8, 10],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    bassNotes: ['A1', null, 'A1', null, 'C2', null, 'G1', null, 'A1', null, 'F1', null, 'E1', null, 'G1', null],
    bassOsc: 'sawtooth',
  },
  'fast-punk': {
    kickSteps: [0, 2, 5, 8, 10, 13],
    snareSteps: [4, 12, 15],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    bassNotes: ['E2', 'E2', 'E2', 'E2', 'G2', 'G2', 'G2', 'G2', 'A2', 'A2', 'A2', 'A2', 'B2', 'B2', 'A2', 'G2'],
    bassOsc: 'square',
  },
  'pixel-boss': {
    kickSteps: [0, 3, 6, 8, 10, 14],
    snareSteps: [4, 12, 15],
    hatSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    bassNotes: ['D2', 'D3', 'A2', 'F2', 'D2', 'D3', 'C3', 'A2', 'Bb1', 'Bb2', 'F2', 'D2', 'C2', 'C3', 'G2', 'E2'],
    bassOsc: 'square',
  },
  'ambient-voxel': {
    kickSteps: [0, 10],
    snareSteps: [8],
    hatSteps: [4, 12],
    bassNotes: ['C2', null, null, null, 'G2', null, null, null, 'A1', null, null, null, 'F2', null, null, null],
    bassOsc: 'triangle',
  },
};

export interface JamRealTriggers {
  onDrumHit: (kind: 'kick' | 'snare' | 'hihatClosed', velocity: number) => boolean;
  onBassNote: (midiNote: number, durationSec: number, velocity: number) => boolean;
}

export class JamCompanion {
  readonly output: Tone.Gain;

  private readonly kick: Tone.MembraneSynth;
  private readonly snareBody: Tone.MembraneSynth;
  private readonly snare: Tone.NoiseSynth;
  private readonly hatFilter: Tone.Filter;
  private readonly hat: Tone.NoiseSynth;
  private readonly bass: Tone.MonoSynth;
  private sequence: Tone.Sequence<number> | null = null;
  private realTriggers: JamRealTriggers | null = null;

  private activeLoopId = STARTER_JAM_LOOPS[0]?.id ?? 'classic-metal';
  private bpm = STARTER_JAM_LOOPS[0]?.defaultBpm ?? 140;
  private playing = false;
  private currentStep = 0;
  private stepListeners = new Set<(step: number) => void>();

  setRealTriggers(triggers: JamRealTriggers | null): void {
    this.realTriggers = triggers;
  }

  constructor() {
    this.output = new Tone.Gain(0.58);

    this.kick = new Tone.MembraneSynth({
      pitchDecay: 0.04,
      octaves: 6,
      envelope: { attack: 0.001, decay: 0.24, sustain: 0, release: 0.1 },
      volume: -4,
    }).connect(this.output);

    this.snareBody = new Tone.MembraneSynth({
      pitchDecay: 0.025,
      octaves: 2,
      envelope: { attack: 0.004, decay: 0.1, sustain: 0, release: 0.06 },
      volume: -9,
    }).connect(this.output);

    this.snare = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.004, decay: 0.14, sustain: 0, release: 0.05 },
      volume: -10,
    }).connect(this.output);

    this.hatFilter = new Tone.Filter({ type: 'highpass', frequency: 7500 }).connect(this.output);
    this.hat = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.003, decay: 0.04, sustain: 0, release: 0.02 },
      volume: -15,
    }).connect(this.hatFilter);

    this.bass = new Tone.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 2, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.005, decay: 0.12, sustain: 0.35, release: 0.08 },
      filterEnvelope: {
        attack: 0.004,
        decay: 0.1,
        sustain: 0.2,
        release: 0.08,
        baseFrequency: 120,
        octaves: 2.5,
      },
      volume: -11,
    }).connect(this.output);
  }

  getLoops(): readonly JamLoopDefinition[] {
    return STARTER_JAM_LOOPS;
  }

  getActiveLoopId(): string {
    return this.activeLoopId;
  }

  getBpm(): number {
    return this.bpm;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  getCurrentStep(): number {
    return this.currentStep;
  }

  setLoop(loopId: string): void {
    const def = STARTER_JAM_LOOPS.find((l) => l.id === loopId);
    if (!def) return;
    this.activeLoopId = def.id;
    this.setBpm(def.defaultBpm);
    const pattern = LOOP_PATTERNS[def.id];
    if (pattern) {
      this.bass.oscillator.type = pattern.bassOsc;
    }
  }

  setBpm(bpm: number): void {
    const safe = Math.max(60, Math.min(220, Math.round(bpm)));
    this.bpm = safe;
    Tone.getTransport().bpm.rampTo(safe, 0.05);
  }

  start(): void {
    const transport = Tone.getTransport();
    transport.bpm.value = this.bpm;
    const pattern = LOOP_PATTERNS[this.activeLoopId];
    if (pattern) {
      this.bass.oscillator.type = pattern.bassOsc;
    }

    if (!this.sequence) {
      const steps = Array.from({ length: 16 }, (_, i) => i);
      this.sequence = new Tone.Sequence<number>(
        (time, step) => {
          const activePattern = LOOP_PATTERNS[this.activeLoopId];
          if (!activePattern) return;

          if (activePattern.kickSteps.includes(step)) {
            if (!this.realTriggers?.onDrumHit('kick', 0.88)) {
              this.kick.triggerAttackRelease('C1', '16n', time, 0.95);
            }
          }
          if (activePattern.snareSteps.includes(step)) {
            if (!this.realTriggers?.onDrumHit('snare', 0.82)) {
              this.snareBody.triggerAttackRelease('E3', '16n', time, 0.75);
              this.snare.triggerAttackRelease('16n', time, 0.8);
            }
          }
          if (activePattern.hatSteps.includes(step)) {
            const hatVel = step % 4 === 0 ? 0.52 : 0.3;
            if (!this.realTriggers?.onDrumHit('hihatClosed', hatVel)) {
              this.hat.triggerAttackRelease('32n', time, hatVel);
            }
          }
          const bassNote = activePattern.bassNotes[step];
          if (bassNote) {
            const midi = Tone.Frequency(bassNote).toMidi();
            const stepSec = Math.max(0.12, 15 / this.bpm);
            if (!this.realTriggers?.onBassNote(midi, stepSec * 1.4, 0.72)) {
              this.bass.triggerAttackRelease(bassNote, '16n', time, 0.78);
            }
          }

          Tone.getDraw().schedule(() => {
            this.currentStep = step;
            for (const listener of this.stepListeners) {
              listener(step);
            }
          }, time);
        },
        steps,
        '16n'
      );
      this.sequence.start(0);
    }

    if (transport.state !== 'started') {
      transport.start();
    }
    this.playing = true;
  }

  stop(): void {
    const transport = Tone.getTransport();
    transport.stop();
    transport.position = 0;
    this.playing = false;
    this.currentStep = 0;
    for (const listener of this.stepListeners) {
      listener(0);
    }
  }

  toggle(): boolean {
    if (this.playing) {
      this.stop();
    } else {
      this.start();
    }
    return this.playing;
  }

  onStep(listener: (step: number) => void): () => void {
    this.stepListeners.add(listener);
    return () => {
      this.stepListeners.delete(listener);
    };
  }

  dispose(): void {
    this.stop();
    this.sequence?.dispose();
    this.sequence = null;
    this.kick.dispose();
    this.snareBody.dispose();
    this.snare.dispose();
    this.hat.dispose();
    this.hatFilter.dispose();
    this.bass.dispose();
    this.output.dispose();
  }
}
