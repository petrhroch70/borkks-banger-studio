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

  // --- Kompletní rozšíření na VŠECH 118 reálných studiových HD nástrojů FluidR3_GM (+76) ---
  // Piana, Mallets & Varhany / Akordeony
  makeHdPreset('hd-glockenspiel', 'HD Glockenspiel Bells', 'piano-keys', ['Classic', 'Game OST', 'Ambient'], '#67e8f9', { provider: 'soundfont', instrument: 'glockenspiel', volume: 114 }),
  makeHdPreset('hd-xylophone', 'HD Concert Xylophone', 'orchestra', ['Classic', 'Game OST'], '#a3e635', { provider: 'soundfont', instrument: 'xylophone', volume: 114 }),
  makeHdPreset('hd-tubular-bells', 'HD Cathedral Tubular Bells', 'orchestra', ['Classic', 'Metal', 'Game OST'], '#c084fc', { provider: 'soundfont', instrument: 'tubular_bells', volume: 114 }),
  makeHdPreset('hd-dulcimer', 'HD Hammered Dulcimer', 'orchestra', ['Classic', 'Ambient', 'Game OST'], '#f59e0b', { provider: 'soundfont', instrument: 'dulcimer', volume: 114 }),
  makeHdPreset('hd-percussive-organ', 'HD Percussive Jazz Organ', 'piano-keys', ['Rock', 'Classic'], '#38bdf8', { provider: 'soundfont', instrument: 'percussive_organ', volume: 112 }),
  makeHdPreset('hd-rock-organ-hd', 'HD Overdrive Rock Organ', 'piano-keys', ['Rock', 'Metal', 'Punk'], '#22d3ee', { provider: 'soundfont', instrument: 'rock_organ', volume: 114 }),
  makeHdPreset('hd-reed-organ', 'HD Vintage Reed Organ', 'piano-keys', ['Classic', 'Ambient'], '#818cf8', { provider: 'soundfont', instrument: 'reed_organ', volume: 112 }),
  makeHdPreset('hd-accordion', 'HD French Accordion', 'piano-keys', ['Classic', 'Rock'], '#fb7185', { provider: 'soundfont', instrument: 'accordion', volume: 114 }),
  makeHdPreset('hd-tango-accordion', 'HD Bandoneon Tango Accordion', 'piano-keys', ['Classic', 'Game OST'], '#f43f5e', { provider: 'soundfont', instrument: 'tango_accordion', volume: 114 }),
  makeHdPreset('hd-harmonica', 'HD Blues Harmonica', 'orchestra', ['Rock', 'Grunge', 'Classic'], '#fbbf24', { provider: 'soundfont', instrument: 'harmonica', volume: 114 }),

  // Kytary & Basy
  makeHdPreset('hd-muted-guitar', 'HD Palm-Muted Metal Guitar', 'guitar-bass', ['Metal', 'Nu-Metal', 'Punk'], '#ef4444', { provider: 'soundfont', instrument: 'electric_guitar_muted', volume: 116 }),
  makeHdPreset('hd-guitar-harmonics', 'HD Electric Guitar Harmonics', 'guitar-bass', ['Metal', 'Rock', 'Ambient'], '#f97316', { provider: 'soundfont', instrument: 'guitar_harmonics', volume: 116 }),
  makeHdPreset('hd-fretless-bass', 'HD Fretless Studio Bass', 'guitar-bass', ['Classic', 'Ambient', 'Rock'], '#14b8a6', { provider: 'soundfont', instrument: 'fretless_bass', volume: 118 }),
  makeHdPreset('hd-slap-bass-2', 'HD Slap Bass Bright', 'guitar-bass', ['Nu-Metal', 'Rock', 'Punk'], '#84cc16', { provider: 'soundfont', instrument: 'slap_bass_2', volume: 118 }),
  makeHdPreset('hd-synth-bass-1', 'HD Analog Synth Bass 1', 'guitar-bass', ['Game OST', 'Nu-Metal'], '#a855f7', { provider: 'soundfont', instrument: 'synth_bass_1', volume: 118 }),
  makeHdPreset('hd-synth-bass-2', 'HD Sub Punch Synth Bass 2', 'guitar-bass', ['Nu-Metal', 'Game OST', 'Ambient'], '#10b981', { provider: 'soundfont', instrument: 'synth_bass_2', volume: 118 }),

  // Smyčce, Sbory & Orchestr
  makeHdPreset('hd-viola', 'HD Solo Viola', 'orchestra', ['Classic', 'Ambient'], '#e879f9', { provider: 'soundfont', instrument: 'viola', volume: 114 }),
  makeHdPreset('hd-contrabass', 'HD Orchestral Contrabass', 'orchestra', ['Classic', 'Metal'], '#be123c', { provider: 'soundfont', instrument: 'contrabass', volume: 118 }),
  makeHdPreset('hd-tremolo-strings', 'HD Suspense Tremolo Strings', 'orchestra', ['Game OST', 'Classic', 'Metal'], '#f43f5e', { provider: 'soundfont', instrument: 'tremolo_strings', volume: 114 }),
  makeHdPreset('hd-string-ensemble-2', 'HD Slow Cinema Strings', 'orchestra', ['Classic', 'Ambient', 'Game OST'], '#60a5fa', { provider: 'soundfont', instrument: 'string_ensemble_2', volume: 112 }),
  makeHdPreset('hd-synth-strings-1', 'HD 80s Synth Strings 1', 'pixel-synth', ['Classic', 'Rock', 'Ambient'], '#c084fc', { provider: 'soundfont', instrument: 'synth_strings_1', volume: 112 }),
  makeHdPreset('hd-synth-strings-2', 'HD Warm Synth Strings 2', 'pixel-synth', ['Ambient', 'Game OST'], '#818cf8', { provider: 'soundfont', instrument: 'synth_strings_2', volume: 112 }),
  makeHdPreset('hd-voice-oohs', 'HD Ethereal Voice Oohs', 'orchestra', ['Ambient', 'Game OST', 'Classic'], '#a78bfa', { provider: 'soundfont', instrument: 'voice_oohs', volume: 114 }),
  makeHdPreset('hd-synth-choir', 'HD Cathedral Synth Choir', 'pixel-synth', ['Metal', 'Ambient', 'Game OST'], '#d946ef', { provider: 'soundfont', instrument: 'synth_choir', volume: 114 }),
  makeHdPreset('hd-orchestra-hit', 'HD Epic Orchestra Hit', 'orchestra', ['Game OST', 'Metal', 'Classic'], '#facc15', { provider: 'soundfont', instrument: 'orchestra_hit', volume: 118 }),
  makeHdPreset('hd-timpani', 'HD Concert Timpani', 'drums', ['Classic', 'Game OST', 'Metal'], '#dc2626', { provider: 'soundfont', instrument: 'timpani', volume: 120 }),

  // Žestě & Dřevěné dechy
  makeHdPreset('hd-trombone', 'HD Concert Trombone', 'orchestra', ['Classic', 'Rock', 'Punk'], '#f59e0b', { provider: 'soundfont', instrument: 'trombone', volume: 114 }),
  makeHdPreset('hd-tuba', 'HD Deep Brass Tuba', 'orchestra', ['Classic', 'Game OST'], '#d97706', { provider: 'soundfont', instrument: 'tuba', volume: 118 }),
  makeHdPreset('hd-muted-trumpet', 'HD Jazz Muted Trumpet', 'orchestra', ['Classic', 'Ambient'], '#fcd34d', { provider: 'soundfont', instrument: 'muted_trumpet', volume: 114 }),
  makeHdPreset('hd-synth-brass-1', 'HD 80s Synth Brass 1', 'pixel-synth', ['Rock', 'Game OST', 'Classic'], '#fbbf24', { provider: 'soundfont', instrument: 'synth_brass_1', volume: 114 }),
  makeHdPreset('hd-synth-brass-2', 'HD Power Synth Brass 2', 'pixel-synth', ['Game OST', 'Rock'], '#f97316', { provider: 'soundfont', instrument: 'synth_brass_2', volume: 114 }),
  makeHdPreset('hd-soprano-sax', 'HD Soprano Saxophone', 'orchestra', ['Classic', 'Ambient'], '#fdba74', { provider: 'soundfont', instrument: 'soprano_sax', volume: 114 }),
  makeHdPreset('hd-tenor-sax', 'HD Tenor Saxophone', 'orchestra', ['Rock', 'Classic'], '#fb923c', { provider: 'soundfont', instrument: 'tenor_sax', volume: 114 }),
  makeHdPreset('hd-baritone-sax', 'HD Baritone Saxophone', 'orchestra', ['Rock', 'Punk', 'Classic'], '#ea580c', { provider: 'soundfont', instrument: 'baritone_sax', volume: 116 }),
  makeHdPreset('hd-oboe', 'HD Orchestral Oboe', 'orchestra', ['Classic', 'Game OST'], '#34d399', { provider: 'soundfont', instrument: 'oboe', volume: 114 }),
  makeHdPreset('hd-english-horn', 'HD English Horn', 'orchestra', ['Classic', 'Ambient'], '#10b981', { provider: 'soundfont', instrument: 'english_horn', volume: 114 }),
  makeHdPreset('hd-bassoon', 'HD Concert Bassoon', 'orchestra', ['Classic', 'Game OST'], '#059669', { provider: 'soundfont', instrument: 'bassoon', volume: 116 }),
  makeHdPreset('hd-clarinet', 'HD Concert Clarinet', 'orchestra', ['Classic', 'Ambient'], '#2dd4bf', { provider: 'soundfont', instrument: 'clarinet', volume: 114 }),
  makeHdPreset('hd-piccolo', 'HD Piccolo Flute', 'orchestra', ['Classic', 'Game OST'], '#67e8f9', { provider: 'soundfont', instrument: 'piccolo', volume: 112 }),
  makeHdPreset('hd-recorder', 'HD Medieval Recorder', 'orchestra', ['Classic', 'Game OST'], '#5eead4', { provider: 'soundfont', instrument: 'recorder', volume: 114 }),
  makeHdPreset('hd-pan-flute', 'HD Andean Pan Flute', 'orchestra', ['Ambient', 'Game OST'], '#22d3ee', { provider: 'soundfont', instrument: 'pan_flute', volume: 114 }),
  makeHdPreset('hd-blown-bottle', 'HD Breath Blown Bottle', 'orchestra', ['Ambient', 'Game OST'], '#38bdf8', { provider: 'soundfont', instrument: 'blown_bottle', volume: 114 }),
  makeHdPreset('hd-shakuhachi', 'HD Japanese Shakuhachi', 'orchestra', ['Ambient', 'Game OST'], '#0ea5e9', { provider: 'soundfont', instrument: 'shakuhachi', volume: 114 }),

  // Real Sampled Synth Leads, Pads & Cinematic FX
  makeHdPreset('hd-lead-square', 'HD Sampled Square Lead', 'pixel-synth', ['Game OST', 'Punk'], '#facc15', { provider: 'soundfont', instrument: 'lead_1_square', volume: 114 }),
  makeHdPreset('hd-lead-sawtooth', 'HD Sampled Sawtooth Lead', 'pixel-synth', ['Game OST', 'Metal', 'Rock'], '#fb7185', { provider: 'soundfont', instrument: 'lead_2_sawtooth', volume: 114 }),
  makeHdPreset('hd-lead-calliope', 'HD Calliope Synth Lead', 'pixel-synth', ['Game OST', 'Ambient'], '#f472b6', { provider: 'soundfont', instrument: 'lead_3_calliope', volume: 114 }),
  makeHdPreset('hd-lead-chiff', 'HD Chiff Attack Lead', 'pixel-synth', ['Game OST', 'Rock'], '#38bdf8', { provider: 'soundfont', instrument: 'lead_4_chiff', volume: 114 }),
  makeHdPreset('hd-lead-charang', 'HD Charang Guitar-Synth', 'pixel-synth', ['Rock', 'Metal', 'Game OST'], '#f97316', { provider: 'soundfont', instrument: 'lead_5_charang', volume: 114 }),
  makeHdPreset('hd-lead-voice', 'HD Synth Voice Lead', 'pixel-synth', ['Ambient', 'Game OST'], '#c084fc', { provider: 'soundfont', instrument: 'lead_6_voice', volume: 114 }),
  makeHdPreset('hd-lead-fifths', 'HD Power Fifths Lead', 'pixel-synth', ['Metal', 'Game OST', 'Rock'], '#ef4444', { provider: 'soundfont', instrument: 'lead_7_fifths', volume: 116 }),
  makeHdPreset('hd-lead-bass', 'HD Fat Bass & Lead', 'pixel-synth', ['Nu-Metal', 'Game OST'], '#22d3ee', { provider: 'soundfont', instrument: 'lead_8_bass__lead', volume: 116 }),
  makeHdPreset('hd-pad-new-age', 'HD New Age Space Pad', 'pixel-synth', ['Ambient', 'Game OST'], '#38bdf8', { provider: 'soundfont', instrument: 'pad_1_new_age', volume: 114 }),
  makeHdPreset('hd-pad-warm', 'HD Warm Analog Pad', 'pixel-synth', ['Ambient', 'Classic'], '#60a5fa', { provider: 'soundfont', instrument: 'pad_2_warm', volume: 114 }),
  makeHdPreset('hd-pad-polysynth', 'HD 80s Polysynth Pad', 'pixel-synth', ['Classic', 'Rock', 'Game OST'], '#e879f9', { provider: 'soundfont', instrument: 'pad_3_polysynth', volume: 114 }),
  makeHdPreset('hd-pad-choir', 'HD Space Choir Pad', 'pixel-synth', ['Ambient', 'Game OST'], '#a78bfa', { provider: 'soundfont', instrument: 'pad_4_choir', volume: 114 }),
  makeHdPreset('hd-pad-bowed', 'HD Bowed Glass Pad', 'pixel-synth', ['Ambient', 'Game OST'], '#67e8f9', { provider: 'soundfont', instrument: 'pad_5_bowed', volume: 114 }),
  makeHdPreset('hd-pad-metallic', 'HD Industrial Metallic Pad', 'pixel-synth', ['Nu-Metal', 'Ambient'], '#94a3b8', { provider: 'soundfont', instrument: 'pad_6_metallic', volume: 114 }),
  makeHdPreset('hd-pad-halo', 'HD Angelic Halo Pad', 'pixel-synth', ['Ambient', 'Game OST'], '#818cf8', { provider: 'soundfont', instrument: 'pad_7_halo', volume: 114 }),
  makeHdPreset('hd-pad-sweep', 'HD Filter Sweep Pad', 'pixel-synth', ['Ambient', 'Game OST'], '#2dd4bf', { provider: 'soundfont', instrument: 'pad_8_sweep', volume: 114 }),
  makeHdPreset('hd-fx-rain', 'HD Ice Rain Texture', 'pixel-synth', ['Ambient', 'Game OST'], '#38bdf8', { provider: 'soundfont', instrument: 'fx_1_rain', volume: 114 }),
  makeHdPreset('hd-fx-soundtrack', 'HD Cinema Soundtrack FX', 'pixel-synth', ['Game OST', 'Ambient'], '#c084fc', { provider: 'soundfont', instrument: 'fx_2_soundtrack', volume: 114 }),
  makeHdPreset('hd-fx-crystal', 'HD Crystal Bell FX', 'pixel-synth', ['Ambient', 'Game OST'], '#67e8f9', { provider: 'soundfont', instrument: 'fx_3_crystal', volume: 114 }),
  makeHdPreset('hd-fx-atmosphere', 'HD Dark Atmosphere FX', 'pixel-synth', ['Ambient', 'Nu-Metal'], '#64748b', { provider: 'soundfont', instrument: 'fx_4_atmosphere', volume: 114 }),
  makeHdPreset('hd-fx-brightness', 'HD Shimmer Brightness FX', 'pixel-synth', ['Game OST', 'Ambient'], '#facc15', { provider: 'soundfont', instrument: 'fx_5_brightness', volume: 114 }),
  makeHdPreset('hd-fx-goblins', 'HD Haunted Goblins FX', 'pixel-synth', ['Game OST', 'Ambient'], '#a855f7', { provider: 'soundfont', instrument: 'fx_6_goblins', volume: 114 }),
  makeHdPreset('hd-fx-echoes', 'HD Cavern Echoes FX', 'pixel-synth', ['Ambient', 'Game OST'], '#22d3ee', { provider: 'soundfont', instrument: 'fx_7_echoes', volume: 114 }),
  makeHdPreset('hd-fx-scifi', 'HD Sci-Fi Star Theme FX', 'pixel-synth', ['Game OST', 'Nu-Metal'], '#4ade80', { provider: 'soundfont', instrument: 'fx_8_scifi', volume: 114 }),

  // Světové & Perkusní nástroje
  makeHdPreset('hd-banjo', 'HD Acoustic Country Banjo', 'orchestra', ['Rock', 'Classic'], '#f59e0b', { provider: 'soundfont', instrument: 'banjo', volume: 114 }),
  makeHdPreset('hd-shamisen', 'HD Japanese Shamisen', 'orchestra', ['Game OST', 'Rock'], '#fb7185', { provider: 'soundfont', instrument: 'shamisen', volume: 114 }),
  makeHdPreset('hd-kalimba', 'HD African Kalimba', 'orchestra', ['Ambient', 'Game OST'], '#4ade80', { provider: 'soundfont', instrument: 'kalimba', volume: 116 }),
  makeHdPreset('hd-bagpipe', 'HD Highland Bagpipes', 'orchestra', ['Rock', 'Metal', 'Classic'], '#10b981', { provider: 'soundfont', instrument: 'bagpipe', volume: 114 }),
  makeHdPreset('hd-fiddle', 'HD Celtic Folk Fiddle', 'orchestra', ['Rock', 'Classic', 'Punk'], '#f472b6', { provider: 'soundfont', instrument: 'fiddle', volume: 114 }),
  makeHdPreset('hd-tinkle-bell', 'HD Tinkle Bell Chime', 'orchestra', ['Ambient', 'Game OST'], '#67e8f9', { provider: 'soundfont', instrument: 'tinkle_bell', volume: 114 }),
  makeHdPreset('hd-agogo', 'HD Latin Agogo Bells', 'drums', ['Rock', 'Game OST'], '#facc15', { provider: 'soundfont', instrument: 'agogo', volume: 116 }),
  makeHdPreset('hd-steel-drums', 'HD Caribbean Steel Drums', 'orchestra', ['Game OST', 'Ambient'], '#22d3ee', { provider: 'soundfont', instrument: 'steel_drums', volume: 116 }),
  makeHdPreset('hd-woodblock', 'HD Studio Woodblock', 'drums', ['Classic', 'Game OST'], '#d97706', { provider: 'soundfont', instrument: 'woodblock', volume: 116 }),
  makeHdPreset('hd-melodic-tom', 'HD Melodic Concert Toms', 'drums', ['Rock', 'Metal'], '#f97316', { provider: 'soundfont', instrument: 'melodic_tom', volume: 118 }),
  makeHdPreset('hd-synth-drum', 'HD 80s Simmons Synth Drum', 'drums', ['Rock', 'Game OST'], '#e879f9', { provider: 'soundfont', instrument: 'synth_drum', volume: 118 }),
  makeHdPreset('hd-reverse-cymbal', 'HD Reverse Cymbal Swell', 'drums', ['Metal', 'Ambient', 'Game OST'], '#38bdf8', { provider: 'soundfont', instrument: 'reverse_cymbal', volume: 116 }),
];
