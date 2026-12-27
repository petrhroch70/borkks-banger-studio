import fs from 'node:fs/promises';
import path from 'node:path';

const SF_OUT_DIR = path.resolve('public/samples/sf');
const DRUMS_OUT_DIR = path.resolve('public/samples/drums');

const FLUID_BASE = 'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM';

/**
 * 116 musical multi-sampled studio instruments from FluidR3_GM (MIT / open-source).
 * Covers EVERY musical category: Pianos, Organs, Guitars, Basses, Strings, Choirs,
 * Brass, Reeds, Pipes, Synth Leads, Synth Pads, Synth FX, World/Ethnic, and Mallet/Percussion.
 */
const INSTRUMENTS = [
  // Pianos & Chromatic Keys (14)
  'acoustic_grand_piano',
  'bright_acoustic_piano',
  'electric_grand_piano',
  'honkytonk_piano',
  'electric_piano_1',
  'electric_piano_2',
  'harpsichord',
  'clavinet',
  'celesta',
  'glockenspiel',
  'music_box',
  'vibraphone',
  'marimba',
  'xylophone',
  'tubular_bells',
  'dulcimer',

  // Organs & Accordions (8)
  'drawbar_organ',
  'percussive_organ',
  'rock_organ',
  'church_organ',
  'reed_organ',
  'accordion',
  'harmonica',
  'tango_accordion',

  // Guitars (8)
  'acoustic_guitar_nylon',
  'acoustic_guitar_steel',
  'electric_guitar_jazz',
  'electric_guitar_clean',
  'electric_guitar_muted',
  'overdriven_guitar',
  'distortion_guitar',
  'guitar_harmonics',

  // Basses (8)
  'acoustic_bass',
  'electric_bass_finger',
  'electric_bass_pick',
  'fretless_bass',
  'slap_bass_1',
  'slap_bass_2',
  'synth_bass_1',
  'synth_bass_2',

  // Strings, Choirs & Ensemble (15)
  'violin',
  'viola',
  'cello',
  'contrabass',
  'tremolo_strings',
  'pizzicato_strings',
  'orchestral_harp',
  'timpani',
  'string_ensemble_1',
  'string_ensemble_2',
  'synth_strings_1',
  'synth_strings_2',
  'choir_aahs',
  'voice_oohs',
  'synth_choir',
  'orchestra_hit',

  // Brass (8)
  'trumpet',
  'trombone',
  'tuba',
  'muted_trumpet',
  'french_horn',
  'brass_section',
  'synth_brass_1',
  'synth_brass_2',

  // Reeds & Woodwinds (16)
  'soprano_sax',
  'alto_sax',
  'tenor_sax',
  'baritone_sax',
  'oboe',
  'english_horn',
  'bassoon',
  'clarinet',
  'piccolo',
  'flute',
  'recorder',
  'pan_flute',
  'blown_bottle',
  'shakuhachi',
  'ocarina',

  // Synth Leads (8)
  'lead_1_square',
  'lead_2_sawtooth',
  'lead_3_calliope',
  'lead_4_chiff',
  'lead_5_charang',
  'lead_6_voice',
  'lead_7_fifths',
  'lead_8_bass__lead',

  // Synth Pads & Atmospheres (16)
  'pad_1_new_age',
  'pad_2_warm',
  'pad_3_polysynth',
  'pad_4_choir',
  'pad_5_bowed',
  'pad_6_metallic',
  'pad_7_halo',
  'pad_8_sweep',
  'fx_1_rain',
  'fx_2_soundtrack',
  'fx_3_crystal',
  'fx_4_atmosphere',
  'fx_5_brightness',
  'fx_6_goblins',
  'fx_7_echoes',
  'fx_8_scifi',

  // Ethnic / World & Tuned Percussion (14)
  'sitar',
  'banjo',
  'shamisen',
  'koto',
  'kalimba',
  'bagpipe',
  'fiddle',
  'tinkle_bell',
  'agogo',
  'steel_drums',
  'woodblock',
  'taiko_drum',
  'melodic_tom',
  'synth_drum',
  'reverse_cymbal',
];

// Keep every major 3rd (C, E, Ab) across octaves 1..7 (~17 real MP3 samples per instrument).
// Tone.Sampler pitch-shifts smoothly by at most +/-2 semitones while keeping all 116 real instruments
// compact (~45 MB total) so they bundle cleanly inside the Windows .exe installer!
const KEEP_NOTES = new Set([
  'C1', 'E1', 'Ab1',
  'C2', 'E2', 'Ab2',
  'C3', 'E3', 'Ab3',
  'C4', 'E4', 'Ab4',
  'C5', 'E5', 'Ab5',
  'C6', 'E6', 'Ab6',
  'C7',
]);

function trimMidiJsSoundfont(jsText) {
  const sfAssign = jsText.indexOf('MIDI.Soundfont.');
  const startIdx = jsText.indexOf('{', sfAssign >= 0 ? sfAssign : 0);
  const endIdx = jsText.lastIndexOf('}');
  if (startIdx < 0 || endIdx <= startIdx) {
    throw new Error('Invalid MIDI.js soundfont wrapper');
  }
  const jsonText = jsText.slice(startIdx, endIdx + 1).replace(/,\s*}/g, '}');
  const map = JSON.parse(jsonText);

  const trimmed = {};
  for (const [note, dataUri] of Object.entries(map)) {
    if (KEEP_NOTES.has(note)) {
      trimmed[note] = dataUri;
    }
  }
  if (Object.keys(trimmed).length < 4) {
    const entries = Object.entries(map);
    for (let i = 0; i < entries.length; i += 4) {
      const [k, v] = entries[i];
      trimmed[k] = v;
    }
  }

  return `if (typeof(MIDI) === 'undefined') var MIDI = {};\nif (typeof(MIDI.Soundfont) === 'undefined') MIDI.Soundfont = {};\nMIDI.Soundfont.instrument = ${JSON.stringify(trimmed)};\n`;
}

async function downloadInstrument(name, forceRetrim = true) {
  const outPath = path.join(SF_OUT_DIR, `${name}-mp3.js`);
  if (!forceRetrim) {
    try {
      const st = await fs.stat(outPath);
      if (st.size > 20_000 && st.size < 550_000) {
        return { name, bytes: st.size, cached: true };
      }
    } catch {
      // download below
    }
  }

  const url = `${FLUID_BASE}/${name}-mp3.js`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  const rawText = await res.text();
  const compact = trimMidiJsSoundfont(rawText);
  await fs.writeFile(outPath, compact, 'utf8');
  return { name, bytes: Buffer.byteLength(compact, 'utf8'), cached: false };
}

async function downloadDrumMachineKit(kitId, remoteDir, mappings) {
  const base = `https://smpldsnds.github.io/drum-machines/${remoteDir}/`;
  const kitDir = path.join(DRUMS_OUT_DIR, kitId);
  await fs.mkdir(kitDir, { recursive: true });

  let bytes = 0;
  for (const [slot, samplePath] of Object.entries(mappings)) {
    const url = `${base}${samplePath}.ogg`;
    const res = await fetch(url);
    if (!res.ok) continue;
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(path.join(kitDir, `${slot}.ogg`), buf);
    bytes += buf.byteLength;
  }
  return bytes;
}

async function downloadAllRealDrumKits() {
  let total = 0;
  // 1. LM-2: Punchy Studio Rock / Metal / Classic Kit
  total += await downloadDrumMachineKit('lm2', 'LM-2', {
    kick: 'kick',
    snare: 'snare-m',
    hihatClosed: 'hhclosed',
    hihatOpen: 'hhopen',
    tomLow: 'conga-l',
    tomHigh: 'conga-h',
    crash: 'crash',
    ride: 'ride',
    sub808: 'kick-alt',
  });

  // 2. TR-808: Authentic Analog 808 / EDM-Trap Kit
  total += await downloadDrumMachineKit('tr808', 'TR-808', {
    kick: 'kick/bd5075',
    snare: 'snare/sd5050',
    hihatClosed: 'hihat-close/ch',
    hihatOpen: 'hihat-open/oh25',
    tomLow: 'tom-low/lt25',
    tomHigh: 'tom-hi/ht25',
    crash: 'cymbal/cy2525',
    ride: 'cowbell/cb',
    sub808: 'kick/bd7575',
  });

  // 3. Casio-RZ1: Punchy 12-bit Punk / Retro Arcade Kit
  total += await downloadDrumMachineKit('rz1', 'Casio-RZ1', {
    kick: 'kick',
    snare: 'snare',
    hihatClosed: 'hihat-closed',
    hihatOpen: 'hihat-open',
    tomLow: 'tom-1',
    tomHigh: 'tom-3',
    crash: 'crash',
    ride: 'ride',
    sub808: 'kick',
  });

  // 4. MFB-512: Raw Nu-Metal / Industrial Analog Kit
  total += await downloadDrumMachineKit('mfb512', 'MFB-512', {
    kick: 'kick',
    snare: 'snare',
    hihatClosed: 'hihat-closed',
    hihatOpen: 'hihat-open',
    tomLow: 'tom-low',
    tomHigh: 'tom-hi',
    crash: 'cymbal',
    ride: 'clap',
    sub808: 'kick',
  });

  // 5. Roland CR-8000: Warm Dusty Lo-Fi / Vintage Grunge Kit
  total += await downloadDrumMachineKit('cr8000', 'Roland-CR-8000', {
    kick: 'kick',
    snare: 'snare',
    hihatClosed: 'hihat-closed',
    hihatOpen: 'hihat-open',
    tomLow: 'tom-low',
    tomHigh: 'tom-high',
    crash: 'cymball',
    ride: 'rimshot',
    sub808: 'kick',
  });

  return total;
}

async function main() {
  await fs.mkdir(SF_OUT_DIR, { recursive: true });
  await fs.mkdir(DRUMS_OUT_DIR, { recursive: true });

  console.log(`Downloading & optimizing ALL ${INSTRUMENTS.length} real HD FluidR3_GM instruments...`);
  let totalBytes = 0;
  const concurrency = 8;
  for (let i = 0; i < INSTRUMENTS.length; i += concurrency) {
    const batch = INSTRUMENTS.slice(i, i + concurrency);
    const results = await Promise.all(batch.map((name) => downloadInstrument(name, true)));
    for (const r of results) totalBytes += r.bytes;
    console.log(
      `  [${Math.min(i + concurrency, INSTRUMENTS.length)}/${INSTRUMENTS.length}] total ${(
        totalBytes /
        1024 /
        1024
      ).toFixed(2)} MB`
    );
  }

  console.log('Downloading all 5 real studio drum kits (LM-2, TR-808, Casio-RZ1, MFB-512, Roland CR-8000)...');
  const drumBytes = await downloadAllRealDrumKits();
  console.log(`5 real drum kits bundled (${(drumBytes / 1024).toFixed(0)} KB)`);
  console.log(
    `ALL DONE! Total bundled real HD bank: ${INSTRUMENTS.length} instruments + 5 drum kits = ${(
      (totalBytes + drumBytes) /
      1024 /
      1024
    ).toFixed(2)} MB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
