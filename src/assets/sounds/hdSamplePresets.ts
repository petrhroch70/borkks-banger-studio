import type { AudioPresetDefinition, HdSampleConfig, PresetCategory, PresetGenreTag } from '../../core/audio/types';

function makeHdPreset(
  id: string,
  name: string,
  category: PresetCategory,
  tags: PresetGenreTag[],
  accentColor: string,
  hdSampleConfig: HdSampleConfig,
  fallbackOsc: 'triangle' | 'sawtooth' | 'sine' | 'square' = 'triangle'
): AudioPresetDefinition {
  return {
    id,
    name,
    subtitleKey: `hdPresetSubs.${id}`,
    category,
    tags,
    engine: 'hd-sample',
    isHdSample: true,
    accentColor,
    hdSampleConfig,
    // Safe instant offline fallback while samples download or when offline
    standardConfig: {
      oscillatorType: fallbackOsc,
      envelope: { attack: 0.012, decay: 0.65, sustain: 0.35, release: 0.85 },
      volumeDb: -7,
      filterCutoffHz: 4800,
    },
  };
}

/**
 * 42 curated, 100% free CC0/MIT real multi-sampled studio instruments powered by smplr + CacheStorage
 * (SplendidGrandPiano, Vintage Electric Pianos, Mellotron Tape Library, and MusyngKite GM SoundFonts).
 */
export const HD_SAMPLE_PRESETS: readonly AudioPresetDefinition[] = [
  // --- Piana & Klávesy (11) ---
  makeHdPreset('hd-splendid-grand', 'HD Concert Grand Piano', 'piano-keys', ['Classic', 'Ambient', 'Rock'], '#f8fafc', {
    provider: 'splendid-piano',
    instrument: 'splendid',
    volume: 112,
  }),
  makeHdPreset('hd-wurlitzer-ep200', 'HD Wurlitzer EP200', 'piano-keys', ['Rock', 'Grunge', 'Classic'], '#fbbf24', {
    provider: 'electric-piano',
    instrument: 'WurlitzerEP200',
    volume: 112,
  }),
  makeHdPreset('hd-yamaha-cp80', 'HD Yamaha CP80 Electric Grand', 'piano-keys', ['Rock', 'Classic', 'Ambient'], '#60a5fa', {
    provider: 'electric-piano',
    instrument: 'CP80',
    volume: 110,
  }),
  makeHdPreset('hd-hohner-pianet', 'HD Hohner Pianet T', 'piano-keys', ['Classic', 'Ambient', 'Rock'], '#38bdf8', {
    provider: 'electric-piano',
    instrument: 'PianetT',
    volume: 112,
  }),
  makeHdPreset('hd-tx81z-ep', 'HD 80s FM Electric Piano', 'piano-keys', ['Game OST', 'Ambient', 'Classic'], '#818cf8', {
    provider: 'electric-piano',
    instrument: 'TX81Z',
    volume: 110,
  }),
  makeHdPreset('hd-bright-piano', 'HD Bright Rock Piano', 'piano-keys', ['Rock', 'Punk', 'Classic'], '#e2e8f0', {
    provider: 'soundfont',
    instrument: 'bright_acoustic_piano',
    volume: 114,
  }),
  makeHdPreset('hd-honkytonk', 'HD Honky-Tonk Piano', 'piano-keys', ['Rock', 'Classic', 'Game OST'], '#fcd34d', {
    provider: 'soundfont',
    instrument: 'honkytonk_piano',
    volume: 112,
  }),
  makeHdPreset('hd-harpsichord', 'HD Baroque Harpsichord', 'piano-keys', ['Classic', 'Metal', 'Game OST'], '#c084fc', {
    provider: 'soundfont',
    instrument: 'harpsichord',
    volume: 110,
  }),
  makeHdPreset('hd-clavinet', 'HD Funk Clavinet', 'piano-keys', ['Rock', 'Nu-Metal', 'Classic'], '#fb923c', {
    provider: 'soundfont',
    instrument: 'clavinet',
    volume: 112,
  }),
  makeHdPreset('hd-church-organ', 'HD Cathedral Pipe Organ', 'piano-keys', ['Classic', 'Metal', 'Game OST'], '#a78bfa', {
    provider: 'soundfont',
    instrument: 'church_organ',
    volume: 110,
  }),
  makeHdPreset('hd-drawbar-organ', 'HD Hammond Drawbar Organ', 'piano-keys', ['Rock', 'Metal', 'Classic'], '#22d3ee', {
    provider: 'soundfont',
    instrument: 'drawbar_organ',
    volume: 112,
  }),

  // --- Kytary & Basy (10) ---
  makeHdPreset('hd-distortion-guitar', 'HD Distortion Metal Guitar', 'guitar-bass', ['Metal', 'Nu-Metal', 'Rock'], '#ef4444', {
    provider: 'soundfont',
    instrument: 'distortion_guitar',
    volume: 114,
  }, 'sawtooth'),
  makeHdPreset('hd-overdrive-guitar', 'HD Overdrive Rock Guitar', 'guitar-bass', ['Rock', 'Punk', 'Grunge'], '#f97316', {
    provider: 'soundfont',
    instrument: 'overdriven_guitar',
    volume: 114,
  }, 'sawtooth'),
  makeHdPreset('hd-clean-guitar', 'HD Clean Electric Guitar', 'guitar-bass', ['Grunge', 'Rock', 'Ambient'], '#38bdf8', {
    provider: 'soundfont',
    instrument: 'electric_guitar_clean',
    volume: 114,
  }),
  makeHdPreset('hd-jazz-guitar', 'HD Jazz Hollowbody Guitar', 'guitar-bass', ['Classic', 'Ambient'], '#60a5fa', {
    provider: 'soundfont',
    instrument: 'electric_guitar_jazz',
    volume: 114,
  }),
  makeHdPreset('hd-steel-guitar', 'HD Acoustic Steel Guitar', 'guitar-bass', ['Rock', 'Grunge', 'Classic'], '#f59e0b', {
    provider: 'soundfont',
    instrument: 'acoustic_guitar_steel',
    volume: 115,
  }),
  makeHdPreset('hd-nylon-guitar', 'HD Classical Nylon Guitar', 'guitar-bass', ['Classic', 'Ambient', 'Game OST'], '#d97706', {
    provider: 'soundfont',
    instrument: 'acoustic_guitar_nylon',
    volume: 115,
  }),
  makeHdPreset('hd-pick-bass', 'HD Pick Rock/Metal Bass', 'guitar-bass', ['Metal', 'Punk', 'Rock'], '#fb7185', {
    provider: 'soundfont',
    instrument: 'electric_bass_pick',
    volume: 118,
  }, 'sawtooth'),
  makeHdPreset('hd-finger-bass', 'HD Finger Groove Bass', 'guitar-bass', ['Rock', 'Grunge', 'Nu-Metal'], '#34d399', {
    provider: 'soundfont',
    instrument: 'electric_bass_finger',
    volume: 118,
  }),
  makeHdPreset('hd-slap-bass', 'HD Slap Funk Bass', 'guitar-bass', ['Nu-Metal', 'Rock', 'Game OST'], '#a3e635', {
    provider: 'soundfont',
    instrument: 'slap_bass_1',
    volume: 118,
  }),
  makeHdPreset('hd-acoustic-bass', 'HD Upright Acoustic Bass', 'guitar-bass', ['Classic', 'Ambient'], '#b45309', {
    provider: 'soundfont',
    instrument: 'acoustic_bass',
    volume: 118,
  }),

  // --- Orchestr, Dechy & Světové nástroje (15) ---
  makeHdPreset('hd-string-ensemble', 'HD Symphonic Strings', 'orchestra', ['Classic', 'Game OST', 'Metal'], '#38bdf8', {
    provider: 'soundfont',
    instrument: 'string_ensemble_1',
    volume: 110,
  }),
  makeHdPreset('hd-pizzicato', 'HD Pizzicato Strings', 'orchestra', ['Classic', 'Game OST'], '#67e8f9', {
    provider: 'soundfont',
    instrument: 'pizzicato_strings',
    volume: 114,
  }),
  makeHdPreset('hd-violin', 'HD Solo Violin', 'orchestra', ['Classic', 'Game OST', 'Metal'], '#f472b6', {
    provider: 'soundfont',
    instrument: 'violin',
    volume: 112,
  }),
  makeHdPreset('hd-cello', 'HD Solo Cello', 'orchestra', ['Classic', 'Ambient', 'Metal'], '#e11d48', {
    provider: 'soundfont',
    instrument: 'cello',
    volume: 114,
  }),
  makeHdPreset('hd-harp', 'HD Orchestral Harp', 'orchestra', ['Classic', 'Ambient', 'Game OST'], '#e879f9', {
    provider: 'soundfont',
    instrument: 'orchestral_harp',
    volume: 114,
  }),
  makeHdPreset('hd-brass-section', 'HD Epic Brass Section', 'orchestra', ['Game OST', 'Classic', 'Rock'], '#facc15', {
    provider: 'soundfont',
    instrument: 'brass_section',
    volume: 112,
  }, 'sawtooth'),
  makeHdPreset('hd-trumpet', 'HD Solo Trumpet', 'orchestra', ['Classic', 'Game OST', 'Punk'], '#fbbf24', {
    provider: 'soundfont',
    instrument: 'trumpet',
    volume: 112,
  }),
  makeHdPreset('hd-french-horn', 'HD Cinema French Horn', 'orchestra', ['Classic', 'Game OST', 'Ambient'], '#f59e0b', {
    provider: 'soundfont',
    instrument: 'french_horn',
    volume: 112,
  }),
  makeHdPreset('hd-alto-sax', 'HD Alto Saxophone', 'orchestra', ['Classic', 'Rock', 'Punk'], '#fb923c', {
    provider: 'soundfont',
    instrument: 'alto_sax',
    volume: 112,
  }),
  makeHdPreset('hd-flute', 'HD Concert Flute', 'orchestra', ['Classic', 'Ambient', 'Game OST'], '#5eead4', {
    provider: 'soundfont',
    instrument: 'flute',
    volume: 112,
  }),
  makeHdPreset('hd-ocarina', 'HD Adventure Ocarina', 'orchestra', ['Game OST', 'Ambient'], '#2dd4bf', {
    provider: 'soundfont',
    instrument: 'ocarina',
    volume: 114,
  }),
  makeHdPreset('hd-marimba', 'HD Concert Marimba', 'orchestra', ['Game OST', 'Ambient', 'Classic'], '#a3e635', {
    provider: 'soundfont',
    instrument: 'marimba',
    volume: 116,
  }),
  makeHdPreset('hd-vibraphone', 'HD Jazz Vibraphone', 'orchestra', ['Ambient', 'Classic', 'Game OST'], '#67e8f9', {
    provider: 'soundfont',
    instrument: 'vibraphone',
    volume: 114,
  }),
  makeHdPreset('hd-koto', 'HD Japanese Koto', 'orchestra', ['Game OST', 'Ambient'], '#f43f5e', {
    provider: 'soundfont',
    instrument: 'koto',
    volume: 114,
  }),
  makeHdPreset('hd-sitar', 'HD Indian Sitar', 'orchestra', ['Rock', 'Game OST', 'Ambient'], '#eab308', {
    provider: 'soundfont',
    instrument: 'sitar',
    volume: 114,
  }),

  // --- Mellotron, Sbory & Atmosféra (6) ---
  makeHdPreset('hd-mellotron-choir', 'HD Mellotron 8-Voice Choir', 'pixel-synth', ['Ambient', 'Metal', 'Game OST'], '#c084fc', {
    provider: 'mellotron',
    instrument: '8VOICE CHOIR',
    volume: 110,
  }),
  makeHdPreset('hd-mellotron-strings', 'HD Mellotron 16 Violins', 'pixel-synth', ['Ambient', 'Rock', 'Classic'], '#a855f7', {
    provider: 'mellotron',
    instrument: 'TRON 16VLNS',
    volume: 110,
  }),
  makeHdPreset('hd-mellotron-flute', 'HD Mellotron Tape Flute', 'pixel-synth', ['Ambient', 'Game OST', 'Rock'], '#22d3ee', {
    provider: 'mellotron',
    instrument: 'TRON FLUTE',
    volume: 110,
  }),
  makeHdPreset('hd-celesta', 'HD Haunted Celesta', 'piano-keys', ['Game OST', 'Ambient', 'Classic'], '#818cf8', {
    provider: 'soundfont',
    instrument: 'celesta',
    volume: 114,
  }),
  makeHdPreset('hd-real-music-box', 'HD Real Metal Music Box', 'piano-keys', ['Game OST', 'Ambient'], '#e879f9', {
    provider: 'soundfont',
    instrument: 'music_box',
    volume: 116,
  }),
  makeHdPreset('hd-taiko-drums', 'HD Taiko Boss Drums', 'drums', ['Game OST', 'Metal'], '#ef4444', {
    provider: 'soundfont',
    instrument: 'taiko_drum',
    volume: 120,
  }),
];
