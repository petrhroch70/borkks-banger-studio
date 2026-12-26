import type { PresetGenreTag } from '../audio/types';

export type FrankenChassisId = 'mug-61' | 'poly-84' | 'iron-fx' | 'chip-8' | 'stitch';

export type MugWaveType = 'sawtooth' | 'square' | 'triangle' | 'fatsawtooth';
export type PolyWaveType = 'sawtooth' | 'pulse' | 'fatsawtooth';
export type PolyArpMode = 'up' | 'down' | 'upDown' | 'random';
export type PolyArpRate = '8n' | '16n';
export type ChipArpChord = 'off' | 'minor' | 'major' | 'power' | 'dim';
export type StitchLayerASource =
  | 'haunted-music-box'
  | 'voxel-felt-piano'
  | 'rock-organ'
  | 'marimba-kalimba'
  | 'mic-sample';
export type StitchLayerBType = 'fm' | 'fuzz-saw' | 'pwm-square';
export type StitchLfoTarget = 'filter' | 'pitch' | 'amp';

export interface FrankenCommonParams {
  attack: number; // 0..1
  decay: number; // 0..1
  sustain: number; // 0..1
  release: number; // 0..1
  filterCutoff: number; // 0..1
  filterResonance: number; // 0..1
  filterEnvAmount: number; // 0..1
  drive: number; // 0..1
  delay: number; // 0..1
  reverb: number; // 0..1
  volume: number; // 0..1
}

export interface Mug61Params {
  osc1Wave: MugWaveType;
  osc2Wave: MugWaveType;
  detune: number; // 0..1
  subMix: number; // 0..1
  glide: number; // 0..1
}

export interface Poly84Params {
  waveform: PolyWaveType;
  subMix: number; // 0..1
  chorusDepth: number; // 0..1
  arpEnabled: boolean;
  arpMode: PolyArpMode;
  arpRate: PolyArpRate;
}

export interface IronFxParams {
  harmonicity: number; // 0..1
  modIndex: number; // 0..1
  bitcrushBits: number; // 0..1 (0 = clean 16-bit, 1 = brutal 3-bit)
  ringMix: number; // 0..1
  combResonance: number; // 0..1
  noiseLevel: number; // 0..1
}

export interface Chip8Params {
  pulseWidth: number; // 0..1
  triBassMix: number; // 0..1
  noiseChannel: number; // 0..1
  chipArpChord: ChipArpChord;
  chipArpSpeed: number; // 0..1
}

export interface StitchParams {
  layerASource: StitchLayerASource;
  layerBType: StitchLayerBType;
  abMix: number; // 0..1 (0 = Layer A only, 1 = Layer B only)
  lfoRate: number; // 0..1
  lfoDepth: number; // 0..1
  lfoTarget: StitchLfoTarget;
}

export interface FrankenPatchParams {
  common: FrankenCommonParams;
  mug61: Mug61Params;
  poly84: Poly84Params;
  ironFx: IronFxParams;
  chip8: Chip8Params;
  stitch: StitchParams;
}

export interface FrankenPatch {
  version: 1;
  id: string;
  name: string;
  author: string;
  chassis: FrankenChassisId;
  genre: PresetGenreTag;
  isFactory: boolean;
  createdAt: number;
  params: FrankenPatchParams;
}

/** Normalized continuous knob paths directly bindable via MIDI Learn & Launchpad Faders. */
export type FrankenKnobPath =
  | 'common.attack'
  | 'common.decay'
  | 'common.sustain'
  | 'common.release'
  | 'common.filterCutoff'
  | 'common.filterResonance'
  | 'common.filterEnvAmount'
  | 'common.drive'
  | 'common.delay'
  | 'common.reverb'
  | 'common.volume'
  | 'mug61.detune'
  | 'mug61.subMix'
  | 'mug61.glide'
  | 'poly84.subMix'
  | 'poly84.chorusDepth'
  | 'ironFx.harmonicity'
  | 'ironFx.modIndex'
  | 'ironFx.bitcrushBits'
  | 'ironFx.ringMix'
  | 'ironFx.combResonance'
  | 'ironFx.noiseLevel'
  | 'chip8.pulseWidth'
  | 'chip8.triBassMix'
  | 'chip8.noiseChannel'
  | 'chip8.chipArpSpeed'
  | 'stitch.abMix'
  | 'stitch.lfoRate'
  | 'stitch.lfoDepth';

export const CHASSIS_FADER_TARGETS: Readonly<Record<FrankenChassisId, readonly FrankenKnobPath[]>> = {
  'mug-61': [
    'common.filterCutoff',
    'common.filterResonance',
    'mug61.detune',
    'mug61.subMix',
    'mug61.glide',
    'common.drive',
    'common.delay',
    'common.reverb',
  ],
  'poly-84': [
    'common.filterCutoff',
    'common.filterResonance',
    'poly84.subMix',
    'poly84.chorusDepth',
    'common.attack',
    'common.release',
    'common.delay',
    'common.reverb',
  ],
  'iron-fx': [
    'ironFx.harmonicity',
    'ironFx.modIndex',
    'ironFx.bitcrushBits',
    'ironFx.ringMix',
    'ironFx.combResonance',
    'ironFx.noiseLevel',
    'common.drive',
    'common.filterCutoff',
  ],
  'chip-8': [
    'chip8.pulseWidth',
    'chip8.triBassMix',
    'chip8.noiseChannel',
    'chip8.chipArpSpeed',
    'common.filterCutoff',
    'common.drive',
    'common.delay',
    'common.reverb',
  ],
  stitch: [
    'stitch.abMix',
    'stitch.lfoRate',
    'stitch.lfoDepth',
    'common.filterCutoff',
    'common.filterResonance',
    'common.drive',
    'common.delay',
    'common.reverb',
  ],
};

export function createBaseFrankenParams(): FrankenPatchParams {
  return {
    common: {
      attack: 0.04,
      decay: 0.35,
      sustain: 0.65,
      release: 0.32,
      filterCutoff: 0.72,
      filterResonance: 0.22,
      filterEnvAmount: 0.35,
      drive: 0.2,
      delay: 0.16,
      reverb: 0.22,
      volume: 0.78,
    },
    mug61: {
      osc1Wave: 'sawtooth',
      osc2Wave: 'fatsawtooth',
      detune: 0.28,
      subMix: 0.45,
      glide: 0.12,
    },
    poly84: {
      waveform: 'fatsawtooth',
      subMix: 0.3,
      chorusDepth: 0.55,
      arpEnabled: false,
      arpMode: 'up',
      arpRate: '16n',
    },
    ironFx: {
      harmonicity: 0.32,
      modIndex: 0.48,
      bitcrushBits: 0.25,
      ringMix: 0.2,
      combResonance: 0.35,
      noiseLevel: 0.12,
    },
    chip8: {
      pulseWidth: 0.35,
      triBassMix: 0.45,
      noiseChannel: 0.18,
      chipArpChord: 'minor',
      chipArpSpeed: 0.65,
    },
    stitch: {
      layerASource: 'haunted-music-box',
      layerBType: 'fuzz-saw',
      abMix: 0.48,
      lfoRate: 0.35,
      lfoDepth: 0.32,
      lfoTarget: 'filter',
    },
  };
}

export function getFrankenKnobValue(patch: FrankenPatch, path: FrankenKnobPath): number {
  const [group, key] = path.split('.') as [keyof FrankenPatchParams, string];
  const section = patch.params[group] as unknown as Record<string, unknown>;
  const val = section[key];
  return typeof val === 'number' ? val : 0;
}

export function setFrankenKnobValue(
  patch: FrankenPatch,
  path: FrankenKnobPath,
  value01: number
): FrankenPatch {
  const clamped = Math.max(0, Math.min(1, value01));
  const next = structuredClone(patch);
  const [group, key] = path.split('.') as [keyof FrankenPatchParams, string];
  const section = next.params[group] as unknown as Record<string, unknown>;
  if (typeof section[key] === 'number') {
    section[key] = clamped;
  }
  return next;
}
