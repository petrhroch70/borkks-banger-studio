export type PresetCategory =
  | 'piano-keys'
  | 'guitar-bass'
  | 'pixel-synth'
  | 'orchestra'
  | 'drums';

export type PresetGenreTag =
  | 'Game OST'
  | 'Metal'
  | 'Nu-Metal'
  | 'Grunge'
  | 'Rock'
  | 'Punk'
  | 'Ambient'
  | 'Classic';

export type SynthEngineKind = 'standard' | 'fm' | 'drums' | 'hd-sample';

export type HdSampleProvider =
  | 'splendid-piano'
  | 'electric-piano'
  | 'mellotron'
  | 'soundfont';

export interface HdSampleConfig {
  provider: HdSampleProvider;
  instrument: string;
  volume?: number; // 0..127
}

export interface StandardSynthConfig {
  oscillatorType: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'fatsawtooth' | 'fatsquare' | 'pulse';
  detuneSpread?: number;
  harmonicity?: number;
  envelope: {
    attack: number;
    decay: number;
    sustain: number;
    release: number;
  };
  volumeDb: number;
  filterCutoffHz?: number;
  driveHint?: number;
}

export interface FmSynthConfig {
  harmonicity: number;
  modulationIndex: number;
  oscillatorType: 'sine' | 'triangle' | 'square' | 'sawtooth';
  modulationType: 'sine' | 'triangle' | 'square' | 'sawtooth';
  envelope: {
    attack: number;
    decay: number;
    sustain: number;
    release: number;
  };
  modulationEnvelope: {
    attack: number;
    decay: number;
    sustain: number;
    release: number;
  };
  volumeDb: number;
}

export interface DrumPadSpec {
  note: number;
  name: string;
  shortLabel: string;
  kind: 'kick' | 'snare' | 'hihatClosed' | 'hihatOpen' | 'tomLow' | 'tomHigh' | 'crash' | 'ride';
}

export type RealDrumKitFolder = 'lm2' | 'tr808' | 'rz1' | 'mfb512' | 'cr8000';

export interface AudioPresetDefinition {
  id: string;
  name: string;
  /** Translation key inside locales/*/
  subtitleKey: string;
  category: PresetCategory;
  tags: PresetGenreTag[];
  engine: SynthEngineKind;
  accentColor: string;
  isHdSample?: boolean;
  hdSampleConfig?: HdSampleConfig;
  drumKitFolder?: RealDrumKitFolder;
  standardConfig?: StandardSynthConfig;
  fmConfig?: FmSynthConfig;
  drumPads?: DrumPadSpec[];
}

export type FxModuleId = 'filter' | 'drive' | 'delay' | 'reverb';

export interface FxModuleState {
  id: FxModuleId;
  enabled: boolean;
  /** Primary normalized value 0..1 (MIDI Learn target) */
  amount: number;
  /** Secondary normalized value 0..1 (resonance / tone / feedback / size) */
  secondary: number;
}

export interface FxRackState {
  filter: FxModuleState;
  drive: FxModuleState;
  delay: FxModuleState;
  reverb: FxModuleState;
}

export interface JamLoopDefinition {
  id: string;
  nameKey: string;
  descriptionKey: string;
  genre: PresetGenreTag;
  defaultBpm: number;
}

export interface SoundFontMetadata {
  id: string;
  fileName: string;
  bankName: string;
  soundEngine: string;
  sizeBytes: number;
  isValidSf2: boolean;
  loadedAt: number;
  presetCount?: number;
  sampleCount?: number;
}

export interface SoundFontLoader {
  loadFromArrayBuffer(fileName: string, buffer: ArrayBuffer): Promise<SoundFontMetadata>;
  getLoadedSoundFonts(): SoundFontMetadata[];
  unload(id: string): void;
}
