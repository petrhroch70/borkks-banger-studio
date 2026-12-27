import type { AudioPresetDefinition } from '../audio/types';

export interface SoundHubPackDefinition {
  id: string;
  nameKey: string;
  descKey: string;
  category: 'snes-sf2' | 'metal-rock' | 'ambient' | 'drums';
  license: 'CC0' | 'MIT';
  sizeLabel: string;
  presets: AudioPresetDefinition[];
}

export interface WebPluginSlot {
  id: string;
  name: string;
  vendor: string;
  format: 'WAM2';
  enabled: boolean;
  mix: number;
}

export const INITIAL_WEB_PLUGIN_SLOTS: readonly WebPluginSlot[] = [
  { id: 'wam2-tube-scream', name: 'WAM2 Tube Screamer', vendor: 'BBS Web Audio', format: 'WAM2', enabled: false, mix: 0.45 },
  { id: 'wam2-tape-echo', name: 'WAM2 Cyber Tape Echo', vendor: 'BBS Web Audio', format: 'WAM2', enabled: false, mix: 0.3 },
  { id: 'wam2-shimmer', name: 'WAM2 Voxel Shimmer Hall', vendor: 'BBS Web Audio', format: 'WAM2', enabled: false, mix: 0.35 },
];

/**
 * Offline-installable CC0/MIT expansion sound packs for Sound Hub.
 * Installing a pack registers its presets immediately into PresetRegistry & StorageAdapter.
 */
export const SOUND_HUB_CATALOG: readonly SoundHubPackDefinition[] = [
  {
    id: 'pack-snes-rpg-sf2',
    nameKey: 'soundhub.packs.snes.name',
    descKey: 'soundhub.packs.snes.desc',
    category: 'snes-sf2',
    license: 'CC0',
    sizeLabel: '1.8 MB',
    presets: [
      {
        id: 'pack-snes-ocarina',
        name: 'SNES Hero Ocarina',
        subtitleKey: 'soundhub.packPresets.snesOcarina',
        category: 'orchestra',
        tags: ['Game OST', 'Ambient'],
        engine: 'hd-sample',
        isHdSample: true,
        hdSampleConfig: { provider: 'soundfont', instrument: 'ocarina', volume: 116 },
        accentColor: '#38bdf8',
        standardConfig: {
          oscillatorType: 'sine',
          envelope: { attack: 0.04, decay: 0.3, sustain: 0.78, release: 0.45 },
          volumeDb: -6,
          filterCutoffHz: 3200,
        },
      },
      {
        id: 'pack-snes-boss-organ',
        name: '16-Bit Final Boss Organ',
        subtitleKey: 'soundhub.packPresets.snesBossOrgan',
        category: 'piano-keys',
        tags: ['Game OST', 'Metal'],
        engine: 'hd-sample',
        isHdSample: true,
        hdSampleConfig: { provider: 'soundfont', instrument: 'church_organ', volume: 116 },
        accentColor: '#f43f5e',
        fmConfig: {
          harmonicity: 3,
          modulationIndex: 6.5,
          oscillatorType: 'square',
          modulationType: 'triangle',
          envelope: { attack: 0.01, decay: 0.2, sustain: 0.88, release: 0.35 },
          modulationEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.8, release: 0.3 },
          volumeDb: -10,
        },
      },
    ],
  },
  {
    id: 'pack-djent-metal',
    nameKey: 'soundhub.packs.metal.name',
    descKey: 'soundhub.packs.metal.desc',
    category: 'metal-rock',
    license: 'CC0',
    sizeLabel: '2.4 MB',
    presets: [
      {
        id: 'pack-8string-djent',
        name: '8-String Djent Chug',
        subtitleKey: 'soundhub.packPresets.djentChug',
        category: 'guitar-bass',
        tags: ['Metal', 'Nu-Metal'],
        engine: 'hd-sample',
        isHdSample: true,
        hdSampleConfig: { provider: 'soundfont', instrument: 'distortion_guitar', volume: 118 },
        accentColor: '#ef4444',
        standardConfig: {
          oscillatorType: 'fatsawtooth',
          detuneSpread: 30,
          envelope: { attack: 0.003, decay: 0.22, sustain: 0.42, release: 0.14 },
          volumeDb: -9,
          filterCutoffHz: 2800,
          driveHint: 0.75,
        },
      },
      {
        id: 'pack-thrash-harmonics',
        name: 'Thrash Pinch Lead',
        subtitleKey: 'soundhub.packPresets.thrashLead',
        category: 'guitar-bass',
        tags: ['Metal', 'Rock'],
        engine: 'hd-sample',
        isHdSample: true,
        hdSampleConfig: { provider: 'soundfont', instrument: 'guitar_harmonics', volume: 116 },
        accentColor: '#f97316',
        fmConfig: {
          harmonicity: 4.5,
          modulationIndex: 16,
          oscillatorType: 'sawtooth',
          modulationType: 'square',
          envelope: { attack: 0.004, decay: 0.24, sustain: 0.72, release: 0.28 },
          modulationEnvelope: { attack: 0.002, decay: 0.14, sustain: 0.5, release: 0.2 },
          volumeDb: -10,
        },
      },
    ],
  },
  {
    id: 'pack-voxel-dream',
    nameKey: 'soundhub.packs.ambient.name',
    descKey: 'soundhub.packs.ambient.desc',
    category: 'ambient',
    license: 'MIT',
    sizeLabel: '1.5 MB',
    presets: [
      {
        id: 'pack-ender-glass',
        name: 'Crystal Cave Pluck',
        subtitleKey: 'soundhub.packPresets.crystalCave',
        category: 'pixel-synth',
        tags: ['Ambient', 'Game OST'],
        engine: 'hd-sample',
        isHdSample: true,
        hdSampleConfig: { provider: 'soundfont', instrument: 'fx_3_crystal', volume: 116 },
        accentColor: '#a855f7',
        fmConfig: {
          harmonicity: 6,
          modulationIndex: 4.2,
          oscillatorType: 'sine',
          modulationType: 'sine',
          envelope: { attack: 0.005, decay: 0.9, sustain: 0.1, release: 1.8 },
          modulationEnvelope: { attack: 0.004, decay: 0.4, sustain: 0.05, release: 0.9 },
          volumeDb: -7,
        },
      },
    ],
  },
  {
    id: 'pack-lofi-drums',
    nameKey: 'soundhub.packs.drums.name',
    descKey: 'soundhub.packs.drums.desc',
    category: 'drums',
    license: 'CC0',
    sizeLabel: '1.2 MB',
    presets: [
      {
        id: 'pack-dusty-lofi-kit',
        name: 'Lo-Fi Dusty Kit',
        subtitleKey: 'soundhub.packPresets.lofiKit',
        category: 'drums',
        tags: ['Ambient', 'Grunge'],
        engine: 'drums',
        isHdSample: true,
        drumKitFolder: 'cr8000',
        accentColor: '#eab308',
        drumPads: [
          { note: 36, name: 'Dust Kick', shortLabel: 'KICK', kind: 'kick' },
          { note: 38, name: 'Vinyl Snare', shortLabel: 'SNARE', kind: 'snare' },
          { note: 42, name: 'Soft Hat', shortLabel: 'HAT', kind: 'hihatClosed' },
          { note: 46, name: 'Open Hat', shortLabel: 'OPEN', kind: 'hihatOpen' },
          { note: 45, name: 'Warm Tom', shortLabel: 'TOM', kind: 'tomLow' },
          { note: 49, name: 'Splash', shortLabel: 'CRASH', kind: 'crash' },
        ],
      },
    ],
  },
];
