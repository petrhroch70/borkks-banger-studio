import { CLASSIC_METAL_KIT_PADS, SEVEN_DRUM_KITS } from '../../assets/sounds/drumKits';
import { EXTENDED_PRESETS } from '../../assets/sounds/extendedPresets';
import { HD_SAMPLE_PRESETS } from '../../assets/sounds/hdSamplePresets';
import type { AudioPresetDefinition } from './types';

export { CLASSIC_METAL_KIT_PADS };

const BASE_MELODIC_PRESETS: readonly AudioPresetDefinition[] = [
  // --- Piana & Herní atmosféra (7) ---
  {
    id: 'grand-piano',
    name: 'Grand Piano',
    subtitleKey: 'presetSubs.grand-piano',
    category: 'piano-keys',
    tags: ['Classic', 'Rock', 'Ambient'],
    engine: 'standard',
    accentColor: '#e4e4e7',
    standardConfig: {
      oscillatorType: 'triangle',
      envelope: { attack: 0.008, decay: 0.9, sustain: 0.22, release: 1.3 },
      volumeDb: -5,
      filterCutoffHz: 5200,
    },
  },
  {
    id: 'voxel-felt-piano',
    name: 'Voxel Felt Piano',
    subtitleKey: 'presetSubs.voxel-felt-piano',
    category: 'piano-keys',
    tags: ['Game OST', 'Ambient'],
    engine: 'standard',
    accentColor: '#38bdf8',
    standardConfig: {
      oscillatorType: 'triangle',
      envelope: { attack: 0.018, decay: 0.65, sustain: 0.25, release: 1.6 },
      volumeDb: -6,
      filterCutoffHz: 2400,
    },
  },
  {
    id: 'haunted-music-box',
    name: 'Haunted Music Box',
    subtitleKey: 'presetSubs.haunted-music-box',
    category: 'piano-keys',
    tags: ['Game OST', 'Ambient'],
    engine: 'fm',
    accentColor: '#c084fc',
    fmConfig: {
      harmonicity: 5.01,
      modulationIndex: 11,
      oscillatorType: 'sine',
      modulationType: 'triangle',
      envelope: { attack: 0.004, decay: 1.15, sustain: 0.05, release: 1.6 },
      modulationEnvelope: { attack: 0.002, decay: 0.4, sustain: 0.05, release: 0.8 },
      volumeDb: -8,
    },
  },
  {
    id: 'creepy-toy-piano',
    name: 'Creepy Toy Piano',
    subtitleKey: 'presetSubs.creepy-toy-piano',
    category: 'piano-keys',
    tags: ['Game OST', 'Ambient'],
    engine: 'fm',
    accentColor: '#a855f7',
    fmConfig: {
      harmonicity: 3.12,
      modulationIndex: 14,
      oscillatorType: 'square',
      modulationType: 'sine',
      envelope: { attack: 0.003, decay: 0.48, sustain: 0.04, release: 0.7 },
      modulationEnvelope: { attack: 0.001, decay: 0.2, sustain: 0.02, release: 0.3 },
      volumeDb: -11,
    },
  },
  {
    id: 'rhodes-e-piano',
    name: 'Rhodes E-Piano',
    subtitleKey: 'presetSubs.rhodes-e-piano',
    category: 'piano-keys',
    tags: ['Classic', 'Ambient', 'Grunge'],
    engine: 'fm',
    accentColor: '#60a5fa',
    fmConfig: {
      harmonicity: 2,
      modulationIndex: 2.2,
      oscillatorType: 'sine',
      modulationType: 'sine',
      envelope: { attack: 0.008, decay: 0.85, sustain: 0.32, release: 1.1 },
      modulationEnvelope: { attack: 0.005, decay: 0.35, sustain: 0.1, release: 0.5 },
      volumeDb: -6,
    },
  },
  {
    id: 'rock-organ',
    name: 'Rock Hammond Organ',
    subtitleKey: 'presetSubs.rock-organ',
    category: 'piano-keys',
    tags: ['Rock', 'Metal', 'Punk'],
    engine: 'fm',
    accentColor: '#22d3ee',
    fmConfig: {
      harmonicity: 2,
      modulationIndex: 3.5,
      oscillatorType: 'triangle',
      modulationType: 'sine',
      envelope: { attack: 0.008, decay: 0.1, sustain: 0.9, release: 0.14 },
      modulationEnvelope: { attack: 0.01, decay: 0.1, sustain: 0.85, release: 0.12 },
      volumeDb: -8,
    },
  },
  {
    id: 'gothic-pipe-organ',
    name: 'Gothic Pipe Organ',
    subtitleKey: 'presetSubs.gothic-pipe-organ',
    category: 'piano-keys',
    tags: ['Classic', 'Metal', 'Game OST'],
    engine: 'standard',
    accentColor: '#818cf8',
    standardConfig: {
      oscillatorType: 'fatsquare',
      detuneSpread: 14,
      envelope: { attack: 0.035, decay: 0.2, sustain: 0.92, release: 0.85 },
      volumeDb: -12,
      filterCutoffHz: 4200,
    },
  },

  // --- Rock, Metal & Punk Kytary / Basy (9) ---
  {
    id: 'heavy-power-chord',
    name: 'Heavy Power Chord',
    subtitleKey: 'presetSubs.heavy-power-chord',
    category: 'guitar-bass',
    tags: ['Metal', 'Rock', 'Punk'],
    engine: 'standard',
    accentColor: '#ef4444',
    standardConfig: {
      oscillatorType: 'fatsawtooth',
      detuneSpread: 24,
      envelope: { attack: 0.004, decay: 0.35, sustain: 0.72, release: 0.28 },
      volumeDb: -10,
      filterCutoffHz: 3900,
      driveHint: 0.55,
    },
  },
  {
    id: 'drop-d-numetal-chug',
    name: 'Drop-D Nu-Metal Chug',
    subtitleKey: 'presetSubs.drop-d-numetal-chug',
    category: 'guitar-bass',
    tags: ['Nu-Metal', 'Metal', 'Grunge'],
    engine: 'standard',
    accentColor: '#f97316',
    standardConfig: {
      oscillatorType: 'fatsawtooth',
      detuneSpread: 26,
      envelope: { attack: 0.004, decay: 0.25, sustain: 0.52, release: 0.18 },
      volumeDb: -9,
      filterCutoffHz: 3200,
      driveHint: 0.62,
    },
  },
  {
    id: 'seattle-grunge-fuzz',
    name: 'Seattle Grunge Fuzz',
    subtitleKey: 'presetSubs.seattle-grunge-fuzz',
    category: 'guitar-bass',
    tags: ['Grunge', 'Rock', 'Punk'],
    engine: 'standard',
    accentColor: '#d97706',
    standardConfig: {
      oscillatorType: 'fatsquare',
      detuneSpread: 20,
      envelope: { attack: 0.006, decay: 0.42, sustain: 0.68, release: 0.35 },
      volumeDb: -11,
      filterCutoffHz: 2900,
      driveHint: 0.65,
    },
  },
  {
    id: 'clean-indie-grunge',
    name: 'Clean Indie/Grunge',
    subtitleKey: 'presetSubs.clean-indie-grunge',
    category: 'guitar-bass',
    tags: ['Grunge', 'Rock', 'Ambient'],
    engine: 'standard',
    accentColor: '#94a3b8',
    standardConfig: {
      oscillatorType: 'triangle',
      envelope: { attack: 0.006, decay: 0.58, sustain: 0.25, release: 0.7 },
      volumeDb: -6,
      filterCutoffHz: 4600,
    },
  },
  {
    id: 'punk-overdrive-lead',
    name: 'Punk Overdrive Lead',
    subtitleKey: 'presetSubs.punk-overdrive-lead',
    category: 'guitar-bass',
    tags: ['Punk', 'Rock'],
    engine: 'standard',
    accentColor: '#ec4899',
    standardConfig: {
      oscillatorType: 'sawtooth',
      envelope: { attack: 0.003, decay: 0.18, sustain: 0.78, release: 0.16 },
      volumeDb: -10,
      filterCutoffHz: 6100,
      driveHint: 0.5,
    },
  },
  {
    id: 'galloping-metal-bass',
    name: 'Galloping Metal Bass',
    subtitleKey: 'presetSubs.galloping-metal-bass',
    category: 'guitar-bass',
    tags: ['Metal', 'Rock'],
    engine: 'standard',
    accentColor: '#dc2626',
    standardConfig: {
      oscillatorType: 'sawtooth',
      envelope: { attack: 0.004, decay: 0.19, sustain: 0.55, release: 0.14 },
      volumeDb: -8,
      filterCutoffHz: 1450,
    },
  },
  {
    id: 'gritty-grunge-bass',
    name: 'Gritty Grunge Bass',
    subtitleKey: 'presetSubs.gritty-grunge-bass',
    category: 'guitar-bass',
    tags: ['Grunge', 'Nu-Metal'],
    engine: 'standard',
    accentColor: '#ca8a04',
    standardConfig: {
      oscillatorType: 'square',
      envelope: { attack: 0.006, decay: 0.28, sustain: 0.6, release: 0.2 },
      volumeDb: -9,
      filterCutoffHz: 1150,
    },
  },
  {
    id: 'sub-808-bass',
    name: 'Sub 808 Bass',
    subtitleKey: 'presetSubs.sub-808-bass',
    category: 'guitar-bass',
    tags: ['Nu-Metal', 'Ambient'],
    engine: 'standard',
    accentColor: '#10b981',
    standardConfig: {
      oscillatorType: 'sine',
      envelope: { attack: 0.005, decay: 0.75, sustain: 0.45, release: 0.5 },
      volumeDb: -4,
      filterCutoffHz: 650,
    },
  },
  {
    id: 'acid-reese-bass',
    name: 'Acid Reese Bass',
    subtitleKey: 'presetSubs.acid-reese-bass',
    category: 'guitar-bass',
    tags: ['Nu-Metal', 'Game OST'],
    engine: 'standard',
    accentColor: '#84cc16',
    standardConfig: {
      oscillatorType: 'fatsawtooth',
      detuneSpread: 32,
      envelope: { attack: 0.008, decay: 0.3, sustain: 0.8, release: 0.22 },
      volumeDb: -10,
      filterCutoffHz: 1850,
    },
  },

  // --- Pixel, Boss-Battle & Synthy (12) ---
  {
    id: 'determination-square',
    name: 'Determination Square',
    subtitleKey: 'presetSubs.determination-square',
    category: 'pixel-synth',
    tags: ['Game OST', 'Punk'],
    engine: 'standard',
    accentColor: '#facc15',
    standardConfig: {
      oscillatorType: 'square',
      envelope: { attack: 0.003, decay: 0.14, sustain: 0.68, release: 0.12 },
      volumeDb: -11,
      filterCutoffHz: 7500,
    },
  },
  {
    id: 'boss-battle-lead',
    name: 'Boss Battle Lead',
    subtitleKey: 'presetSubs.boss-battle-lead',
    category: 'pixel-synth',
    tags: ['Game OST', 'Metal', 'Rock'],
    engine: 'standard',
    accentColor: '#fb7185',
    standardConfig: {
      oscillatorType: 'fatsawtooth',
      detuneSpread: 18,
      envelope: { attack: 0.006, decay: 0.22, sustain: 0.78, release: 0.26 },
      volumeDb: -10,
      filterCutoffHz: 6200,
      driveHint: 0.35,
    },
  },
  {
    id: 'snes-retro-brass',
    name: 'SNES Retro Brass',
    subtitleKey: 'presetSubs.snes-retro-brass',
    category: 'pixel-synth',
    tags: ['Game OST', 'Classic'],
    engine: 'standard',
    accentColor: '#fbbf24',
    standardConfig: {
      oscillatorType: 'sawtooth',
      envelope: { attack: 0.04, decay: 0.22, sustain: 0.75, release: 0.3 },
      volumeDb: -10,
      filterCutoffHz: 3400,
    },
  },
  {
    id: 'moog-fat-lead',
    name: 'Moog Fat Lead',
    subtitleKey: 'presetSubs.moog-fat-lead',
    category: 'pixel-synth',
    tags: ['Rock', 'Classic', 'Game OST'],
    engine: 'standard',
    accentColor: '#f59e0b',
    standardConfig: {
      oscillatorType: 'fatsawtooth',
      detuneSpread: 16,
      envelope: { attack: 0.008, decay: 0.2, sustain: 0.85, release: 0.24 },
      volumeDb: -10,
      filterCutoffHz: 4800,
    },
  },
  {
    id: '80s-saw-brass',
    name: '80s Saw Brass',
    subtitleKey: 'presetSubs.80s-saw-brass',
    category: 'pixel-synth',
    tags: ['Classic', 'Rock'],
    engine: 'standard',
    accentColor: '#f472b6',
    standardConfig: {
      oscillatorType: 'fatsawtooth',
      detuneSpread: 22,
      envelope: { attack: 0.06, decay: 0.35, sustain: 0.72, release: 0.48 },
      volumeDb: -11,
      filterCutoffHz: 4100,
    },
  },
  {
    id: 'festival-supersaw',
    name: 'Festival Supersaw',
    subtitleKey: 'presetSubs.festival-supersaw',
    category: 'pixel-synth',
    tags: ['Game OST', 'Punk'],
    engine: 'standard',
    accentColor: '#06b6d4',
    standardConfig: {
      oscillatorType: 'fatsawtooth',
      detuneSpread: 38,
      envelope: { attack: 0.012, decay: 0.28, sustain: 0.85, release: 0.42 },
      volumeDb: -12,
      filterCutoffHz: 9500,
    },
  },
  {
    id: 'fm-bell-pluck',
    name: 'FM Bell Pluck',
    subtitleKey: 'presetSubs.fm-bell-pluck',
    category: 'pixel-synth',
    tags: ['Game OST', 'Ambient'],
    engine: 'fm',
    accentColor: '#2dd4bf',
    fmConfig: {
      harmonicity: 4,
      modulationIndex: 7.5,
      oscillatorType: 'sine',
      modulationType: 'sine',
      envelope: { attack: 0.002, decay: 0.55, sustain: 0.05, release: 0.8 },
      modulationEnvelope: { attack: 0.002, decay: 0.25, sustain: 0.02, release: 0.4 },
      volumeDb: -8,
    },
  },
  {
    id: 'cyberpunk-arp',
    name: 'Cyberpunk Arp',
    subtitleKey: 'presetSubs.cyberpunk-arp',
    category: 'pixel-synth',
    tags: ['Game OST', 'Nu-Metal'],
    engine: 'standard',
    accentColor: '#34d399',
    standardConfig: {
      oscillatorType: 'pulse',
      envelope: { attack: 0.004, decay: 0.16, sustain: 0.35, release: 0.18 },
      volumeDb: -10,
      filterCutoffHz: 5400,
    },
  },
  {
    id: 'warm-ambient-pad',
    name: 'Warm Ambient Pad',
    subtitleKey: 'presetSubs.warm-ambient-pad',
    category: 'pixel-synth',
    tags: ['Ambient', 'Game OST'],
    engine: 'standard',
    accentColor: '#38bdf8',
    standardConfig: {
      oscillatorType: 'fatsawtooth',
      detuneSpread: 20,
      envelope: { attack: 0.55, decay: 0.8, sustain: 0.85, release: 1.9 },
      volumeDb: -14,
      filterCutoffHz: 1800,
    },
  },
  {
    id: 'dark-industrial-drone',
    name: 'Dark Industrial Drone',
    subtitleKey: 'presetSubs.dark-industrial-drone',
    category: 'pixel-synth',
    tags: ['Nu-Metal', 'Ambient', 'Metal'],
    engine: 'fm',
    accentColor: '#64748b',
    fmConfig: {
      harmonicity: 1.5,
      modulationIndex: 18,
      oscillatorType: 'sawtooth',
      modulationType: 'square',
      envelope: { attack: 0.35, decay: 0.6, sustain: 0.85, release: 1.4 },
      modulationEnvelope: { attack: 0.2, decay: 0.8, sustain: 0.7, release: 1.0 },
      volumeDb: -13,
    },
  },
  {
    id: 'haunted-choir-pad',
    name: 'Haunted Choir Pad',
    subtitleKey: 'presetSubs.haunted-choir-pad',
    category: 'pixel-synth',
    tags: ['Ambient', 'Game OST', 'Classic'],
    engine: 'standard',
    accentColor: '#a78bfa',
    standardConfig: {
      oscillatorType: 'triangle',
      envelope: { attack: 0.42, decay: 0.6, sustain: 0.88, release: 1.7 },
      volumeDb: -9,
      filterCutoffHz: 2100,
    },
  },
  {
    id: 'glitch-metallic-lead',
    name: 'Glitch Metallic Lead',
    subtitleKey: 'presetSubs.glitch-metallic-lead',
    category: 'pixel-synth',
    tags: ['Nu-Metal', 'Game OST'],
    engine: 'fm',
    accentColor: '#e879f9',
    fmConfig: {
      harmonicity: 6.5,
      modulationIndex: 22,
      oscillatorType: 'square',
      modulationType: 'sawtooth',
      envelope: { attack: 0.004, decay: 0.24, sustain: 0.55, release: 0.25 },
      modulationEnvelope: { attack: 0.002, decay: 0.16, sustain: 0.4, release: 0.2 },
      volumeDb: -12,
    },
  },

  // --- Orchestr & Akustika (4) ---
  {
    id: 'epic-boss-strings',
    name: 'Epic Boss Strings',
    subtitleKey: 'presetSubs.epic-boss-strings',
    category: 'orchestra',
    tags: ['Classic', 'Game OST', 'Metal'],
    engine: 'standard',
    accentColor: '#fb7185',
    standardConfig: {
      oscillatorType: 'fatsawtooth',
      detuneSpread: 18,
      envelope: { attack: 0.28, decay: 0.45, sustain: 0.88, release: 1.1 },
      volumeDb: -12,
      filterCutoffHz: 3300,
    },
  },
  {
    id: 'solo-cello',
    name: 'Solo Cello',
    subtitleKey: 'presetSubs.solo-cello',
    category: 'orchestra',
    tags: ['Classic', 'Ambient'],
    engine: 'standard',
    accentColor: '#d97706',
    standardConfig: {
      oscillatorType: 'sawtooth',
      envelope: { attack: 0.16, decay: 0.35, sustain: 0.8, release: 0.65 },
      volumeDb: -9,
      filterCutoffHz: 1950,
    },
  },
  {
    id: 'cinematic-brass',
    name: 'Cinematic Brass',
    subtitleKey: 'presetSubs.cinematic-brass',
    category: 'orchestra',
    tags: ['Classic', 'Game OST'],
    engine: 'standard',
    accentColor: '#eab308',
    standardConfig: {
      oscillatorType: 'fatsawtooth',
      detuneSpread: 24,
      envelope: { attack: 0.12, decay: 0.35, sustain: 0.82, release: 0.65 },
      volumeDb: -11,
      filterCutoffHz: 2900,
    },
  },
  {
    id: 'marimba-kalimba',
    name: 'Marimba / Kalimba',
    subtitleKey: 'presetSubs.marimba-kalimba',
    category: 'orchestra',
    tags: ['Ambient', 'Game OST', 'Classic'],
    engine: 'fm',
    accentColor: '#4ade80',
    fmConfig: {
      harmonicity: 3.9,
      modulationIndex: 2.8,
      oscillatorType: 'sine',
      modulationType: 'triangle',
      envelope: { attack: 0.002, decay: 0.34, sustain: 0.01, release: 0.42 },
      modulationEnvelope: { attack: 0.001, decay: 0.1, sustain: 0.01, release: 0.15 },
      volumeDb: -6,
    },
  },
];

/**
 * Maps legacy synthetic preset IDs to our locally bundled FluidR3_GM real HD multi-samples
 * inside `public/samples/sf/*.js` so ALL realistic instruments play genuine studio recordings offline!
 */
const REAL_HD_UPGRADE_MAP: Readonly<Record<string, string>> = {
  // Piana & Klávesy
  'grand-piano': 'acoustic_grand_piano',
  'voxel-felt-piano': 'acoustic_grand_piano',
  'haunted-music-box': 'music_box',
  'creepy-toy-piano': 'celesta',
  'rhodes-e-piano': 'electric_piano_1',
  'rock-organ': 'rock_organ',
  'gothic-pipe-organ': 'church_organ',
  'salamander-concert-grand': 'acoustic_grand_piano',
  'bright-rock-piano': 'bright_acoustic_piano',
  'wurlitzer-crunch': 'electric_piano_2',
  'funky-clavinet': 'clavinet',
  'doom-sub-organ': 'church_organ',
  // Kytary & Basy
  'heavy-power-chord': 'distortion_guitar',
  'drop-d-numetal-chug': 'distortion_guitar',
  'seattle-grunge-fuzz': 'overdriven_guitar',
  'clean-indie-grunge': 'electric_guitar_clean',
  'punk-overdrive-lead': 'overdriven_guitar',
  'galloping-metal-bass': 'electric_bass_pick',
  'gritty-grunge-bass': 'electric_bass_finger',
  'sub-808-bass': 'synth_bass_2',
  'acid-reese-bass': 'synth_bass_1',
  'slap-numetal-bass': 'slap_bass_1',
  'thrash-palm-mute': 'electric_guitar_muted',
  'britpop-crunch-guitar': 'overdriven_guitar',
  'fretless-fusion-bass': 'fretless_bass',
  // Synthy & Game OST (všechny přepojené na reálné studiové FluidR3_GM multisamply!)
  'determination-square': 'lead_1_square',
  'boss-battle-lead': 'lead_2_sawtooth',
  'snes-retro-brass': 'synth_brass_1',
  'moog-fat-lead': 'lead_8_bass__lead',
  '80s-saw-brass': 'synth_brass_2',
  'festival-supersaw': 'pad_3_polysynth',
  'fm-bell-pluck': 'fx_3_crystal',
  'cyberpunk-arp': 'lead_5_charang',
  'warm-ambient-pad': 'pad_2_warm',
  'dark-industrial-drone': 'fx_4_atmosphere',
  'haunted-choir-pad': 'choir_aahs',
  'glitch-metallic-lead': 'pad_6_metallic',
  'analog-warm-strings': 'synth_strings_1',
  'scifi-sweep-lead': 'fx_8_scifi',
  'nes-pulse-arp': 'lead_1_square',
  'synthwave-bassline': 'synth_bass_1',
  'hyperpop-lead': 'lead_3_calliope',
  'chiptune-tri-sub': 'synth_bass_2',
  'metal-choir-synth': 'synth_choir',
  'vhs-lofi-keys': 'electric_piano_2',
  'industrial-saw-lead': 'lead_7_fifths',
  'dreamy-bell-pad': 'pad_7_halo',
  // Orchestr & Akustika
  'epic-boss-strings': 'string_ensemble_1',
  'solo-cello': 'cello',
  'cinematic-brass': 'brass_section',
  'marimba-kalimba': 'marimba',
  'concert-flute': 'flute',
  'celtic-harp': 'orchestral_harp',
  'orchestral-timpani': 'timpani',
  'pizzicato-strings': 'pizzicato_strings',
  'acoustic-steel-pluck': 'acoustic_guitar_steel',
};

function upgradePresetsToRealHd(
  list: readonly AudioPresetDefinition[]
): AudioPresetDefinition[] {
  return list.map((preset) => {
    const sfInstrument = REAL_HD_UPGRADE_MAP[preset.id] ?? 'acoustic_grand_piano';
    return {
      ...preset,
      engine: 'hd-sample',
      isHdSample: true,
      hdSampleConfig: {
        provider: 'soundfont',
        instrument: sfInstrument,
        volume: 116,
      },
    };
  });
}

/**
 * Complete built-in offline sound bank: 42 curated HD instruments + 56 upgraded melodic presets
 * (backed by 48 locally bundled FluidR3_GM real multi-samples) + 7 drum kits (backed by bundled real LM-2/TR-808 hits).
 */
export const STARTER_PRESETS: readonly AudioPresetDefinition[] = [
  ...HD_SAMPLE_PRESETS,
  ...upgradePresetsToRealHd(BASE_MELODIC_PRESETS),
  ...upgradePresetsToRealHd(EXTENDED_PRESETS),
  ...SEVEN_DRUM_KITS,
];

export class PresetRegistry {
  private presets = new Map<string, AudioPresetDefinition>();

  constructor(initial: readonly AudioPresetDefinition[] = STARTER_PRESETS) {
    for (const preset of initial) {
      this.presets.set(preset.id, preset);
    }
  }

  register(preset: AudioPresetDefinition): void {
    this.presets.set(preset.id, preset);
  }

  getAll(): AudioPresetDefinition[] {
    return Array.from(this.presets.values());
  }

  getById(id: string): AudioPresetDefinition | undefined {
    return this.presets.get(id);
  }

  getDefault(): AudioPresetDefinition {
    const first = this.presets.values().next().value;
    if (!first) {
      throw new Error('PresetRegistry is empty');
    }
    return first;
  }
}
