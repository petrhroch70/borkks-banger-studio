import type { AudioPresetDefinition, DrumPadSpec } from '../../core/audio/types';

const KINDS_16: readonly DrumPadSpec['kind'][] = [
  'kick',
  'kick',
  'snare',
  'snare',
  'hihatClosed',
  'hihatOpen',
  'tomLow',
  'tomHigh',
  'crash',
  'ride',
  'kick',
  'snare',
  'tomLow',
  'tomHigh',
  'hihatClosed',
  'crash',
];

function make16PadKit(labels: readonly string[]): DrumPadSpec[] {
  return Array.from({ length: 16 }, (_, idx) => {
    const label = labels[idx] ?? `PAD ${idx + 1}`;
    return {
      note: 36 + idx,
      name: label,
      shortLabel: label,
      kind: KINDS_16[idx] ?? 'kick',
    };
  });
}

export const CLASSIC_METAL_KIT_PADS = make16PadKit([
  'KICK L', 'KICK R', 'SNARE', 'RIM', 'HH CL', 'HH OP', 'TOM LO', 'TOM HI',
  'CRASH 1', 'RIDE', 'SUB KCK', 'GHOST SN', 'FLR TOM', 'MID TOM', 'PEDAL HH', 'CHINA',
]);

/** 7 complete 16-pad procedural drum kits matching SPEC.md Section 4A. */
export const SEVEN_DRUM_KITS: readonly AudioPresetDefinition[] = [
  {
    id: 'classic-metal-kit',
    name: 'Classic Metal Kit',
    subtitleKey: 'presetSubs.classic-metal-kit',
    category: 'drums',
    tags: ['Metal', 'Rock', 'Punk'],
    engine: 'drums',
    isHdSample: true,
    drumKitFolder: 'lm2',
    accentColor: '#ef4444',
    drumPads: CLASSIC_METAL_KIT_PADS,
  },
  {
    id: 'numetal-industrial-kit',
    name: 'Nu-Metal / Industrial Kit',
    subtitleKey: 'presetSubs.numetal-industrial-kit',
    category: 'drums',
    tags: ['Nu-Metal', 'Metal'],
    engine: 'drums',
    isHdSample: true,
    drumKitFolder: 'mfb512',
    accentColor: '#f97316',
    drumPads: make16PadKit([
      'SUB KCK', 'IND KCK', 'CLANG', 'SNARE', 'METAL HH', 'OPEN HH', 'LOW TOM', 'MID TOM',
      'SMASH', 'BELL', 'STOMP', 'SCRATCH', 'PIPE LO', 'PIPE HI', 'SHAKER', 'CRASH 2',
    ]),
  },
  {
    id: 'grunge-hardrock-kit',
    name: 'Grunge / Hard Rock Kit',
    subtitleKey: 'presetSubs.grunge-hardrock-kit',
    category: 'drums',
    tags: ['Grunge', 'Rock'],
    engine: 'drums',
    isHdSample: true,
    drumKitFolder: 'lm2',
    accentColor: '#d97706',
    drumPads: make16PadKit([
      'ROOM KCK', 'KICK 2', 'FAT SNR', 'RIMSHOT', 'HAT CL', 'HAT OP', 'FLR TOM', 'RCK TOM',
      'CRASH', 'RIDE', 'STOMP', 'FLAM SN', 'LOW TOM', 'HI TOM', 'HALF HH', 'SPLASH',
    ]),
  },
  {
    id: 'fast-punk-kit',
    name: 'Fast Punk Kit',
    subtitleKey: 'presetSubs.fast-punk-kit',
    category: 'drums',
    tags: ['Punk', 'Rock'],
    engine: 'drums',
    isHdSample: true,
    drumKitFolder: 'rz1',
    accentColor: '#ec4899',
    drumPads: make16PadKit([
      'PUNK KCK', 'DBL KCK', 'CRACK', 'RIM', 'FAST HH', 'TRASH HH', 'TOM 1', 'TOM 2',
      'CRASH 1', 'RIDE', 'PUNCH K', 'SNARE 2', 'TOM 3', 'FILL TOM', 'PEDAL HH', 'CRASH 2',
    ]),
  },
  {
    id: 'chiptune-8bit-kit',
    name: '8-Bit Chiptune Kit',
    subtitleKey: 'presetSubs.chiptune-8bit-kit',
    category: 'drums',
    tags: ['Game OST', 'Punk'],
    engine: 'drums',
    isHdSample: true,
    drumKitFolder: 'rz1',
    accentColor: '#facc15',
    drumPads: make16PadKit([
      '8B KICK', 'LO KICK', 'NOISE SN', 'BLIP', 'TICK', 'PSSSH', 'LO BLIP', 'HI BLIP',
      'ZAP', 'COIN', 'PULSE K', 'CRUSH SN', 'TOM 8B', 'BEEP', 'CLICK', 'EXPLODE',
    ]),
  },
  {
    id: 'fortnite-edm-trap-kit',
    name: 'Modern EDM-Trap Kit',
    subtitleKey: 'presetSubs.fortnite-edm-trap-kit',
    category: 'drums',
    tags: ['Game OST', 'Nu-Metal'],
    engine: 'drums',
    isHdSample: true,
    drumKitFolder: 'tr808',
    accentColor: '#22d3ee',
    drumPads: make16PadKit([
      '808 BOOM', 'PUNCH K', 'TRAP SNR', 'CLAP', 'ROLL HH', 'OPEN HH', '808 TOM', 'PERC HI',
      'DROP CR', 'BELL', 'SUB HIT', 'SNAP', 'TOM LO', 'LASER', 'TICK HH', 'SWEEP',
    ]),
  },
  {
    id: 'lofi-dusty-kit',
    name: 'Lo-Fi Dusty Kit',
    subtitleKey: 'presetSubs.lofi-dusty-kit',
    category: 'drums',
    tags: ['Ambient', 'Grunge'],
    engine: 'drums',
    isHdSample: true,
    drumKitFolder: 'cr8000',
    accentColor: '#a78bfa',
    drumPads: make16PadKit([
      'DUST KCK', 'SOFT KCK', 'VINYL SN', 'RIM LO', 'BRUSH CL', 'BRUSH OP', 'WARM LO', 'WARM HI',
      'SPLASH', 'RIDE LO', 'THUMP', 'SNAP LO', 'BONGO 1', 'BONGO 2', 'SHAKER', 'CRACKLE',
    ]),
  },
];
