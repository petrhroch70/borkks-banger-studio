import fs from 'node:fs/promises';
import path from 'node:path';

const SF_OUT_DIR = path.resolve('public/samples/sf');
const DRUMS_OUT_DIR = path.resolve('public/samples/drums');

const FLUID_BASE = 'https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM';

/**
 * 47 curated real multi-sampled studio instruments from FluidR3_GM (MIT / open-source).
 * Covers pianos, electric pianos, rock/metal/acoustic guitars, basses, organs, full orchestra,
 * world instruments, choirs, synths, and percussion.
 */
const INSTRUMENTS = [
  'acoustic_grand_piano',
  'bright_acoustic_piano',
  'electric_grand_piano',
  'honkytonk_piano',
  'electric_piano_1',
  'electric_piano_2',
  'harpsichord',
  'clavinet',
  'celesta',
  'music_box',
  'drawbar_organ',
  'rock_organ',
  'church_organ',
  'acoustic_guitar_nylon',
  'acoustic_guitar_steel',
  'electric_guitar_jazz',
  'electric_guitar_clean',
  'electric_guitar_muted',
  'overdriven_guitar',
  'distortion_guitar',
  'acoustic_bass',
  'electric_bass_finger',
  'electric_bass_pick',
  'fretless_bass',
  'slap_bass_1',
  'synth_bass_1',
  'violin',
  'cello',
  'orchestral_harp',
  'string_ensemble_1',
  'pizzicato_strings',
  'choir_aahs',
  'voice_oohs',
  'trumpet',
  'french_horn',
  'brass_section',
  'alto_sax',
  'flute',
  'ocarina',
  'marimba',
  'vibraphone',
  'koto',
  'sitar',
  'lead_1_square',
  'lead_2_sawtooth',
  'pad_2_warm',
  'synth_brass_1',
  'taiko_drum',
];

// Keep every minor 3rd (C, Eb, Gb, A) across octaves 1..7 (~24 real MP3 samples per instrument).
// smplr's Soundfont loader automatically spreads key ranges cleanly with near-zero pitch artifacts
// while reducing bundle size by ~72%.
const KEEP_NOTES = new Set([
  'C1', 'Eb1', 'Gb1', 'A1',
  'C2', 'Eb2', 'Gb2', 'A2',
  'C3', 'Eb3', 'Gb3', 'A3',
  'C4', 'Eb4', 'Gb4', 'A4',
  'C5', 'Eb5', 'Gb5', 'A5',
  'C6', 'Eb6', 'Gb6', 'A6',
  'C7',
]);

function trimMidiJsSoundfont(jsText) {
  const sfAssign = jsText.indexOf('MIDI.Soundfont.');
  const startIdx = jsText.indexOf('{', sfAssign >= 0 ? sfAssign : 0);
  const endIdx = jsText.lastIndexOf('}');
  if (startIdx < 0 || endIdx <= startIdx) {
    throw new Error('Invalid MIDI.js soundfont wrapper');
  }
  const jsonText = jsText
    .slice(startIdx, endIdx + 1)
    .replace(/,\s*}/g, '}');
  const map = JSON.parse(jsonText);

  const trimmed = {};
  for (const [note, dataUri] of Object.entries(map)) {
    if (KEEP_NOTES.has(note)) {
      trimmed[note] = dataUri;
    }
  }
  // Fallback if instrument uses a narrow note set
  if (Object.keys(trimmed).length < 4) {
    const entries = Object.entries(map);
    for (let i = 0; i < entries.length; i += 3) {
      const [k, v] = entries[i];
      trimmed[k] = v;
    }
  }

  return `if (typeof(MIDI) === 'undefined') var MIDI = {};\nif (typeof(MIDI.Soundfont) === 'undefined') MIDI.Soundfont = {};\nMIDI.Soundfont.instrument = ${JSON.stringify(trimmed)};\n`;
}

async function downloadInstrument(name) {
  const outPath = path.join(SF_OUT_DIR, `${name}-mp3.js`);
  try {
    const st = await fs.stat(outPath);
    if (st.size > 20_000) {
      return { name, bytes: st.size, cached: true };
    }
  } catch {
    // not downloaded yet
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

async function downloadRealDrums() {
  const lm2Base = 'https://smpldsnds.github.io/drum-machines/LM-2/';
  const tr808Base = 'https://smpldsnds.github.io/drum-machines/TR-808/';
  const [lm2Res, tr808Res] = await Promise.all([
    fetch(`${lm2Base}dm.json`),
    fetch(`${tr808Base}dm.json`),
  ]);
  const lm2 = await lm2Res.json();
  const tr808 = await tr808Res.json();

  const pickSample = (base, dm, candidates) => {
    for (const c of candidates) {
      const match = dm.samples.find((s) => s.toLowerCase() === c || s.toLowerCase().includes(c));
      if (match) return `${base}${match}.ogg`;
    }
    return `${base}${dm.samples[0]}.ogg`;
  };

  const drumMap = {
    kick: pickSample(lm2Base, lm2, ['kick', 'kick-alt']),
    snare: pickSample(lm2Base, lm2, ['snare-m', 'snare-h', 'snare']),
    hihatClosed: pickSample(lm2Base, lm2, ['hhclosed', 'hhclosed-short']),
    hihatOpen: pickSample(lm2Base, lm2, ['hhopen']),
    tomLow: pickSample(lm2Base, lm2, ['tom-l', 'tom-ll', 'conga-l']),
    tomHigh: pickSample(lm2Base, lm2, ['tom-h', 'tom-hh', 'conga-h']),
    crash: pickSample(lm2Base, lm2, ['crash']),
    ride: pickSample(lm2Base, lm2, ['ride']),
    sub808: pickSample(tr808Base, tr808, ['kick/bd5075', 'kick/bd5050', 'kick/bd']),
    clap808: pickSample(tr808Base, tr808, ['clap/cp', 'clap']),
  };

  let totalBytes = 0;
  for (const [id, url] of Object.entries(drumMap)) {
    const res = await fetch(url);
    if (!res.ok) {
      // Try .wav fallback if .ogg not present
      const wavUrl = url.replace(/\.ogg$/, '.wav');
      const resWav = await fetch(wavUrl);
      if (!resWav.ok) {
        console.warn(`Skipping drum ${id} (${res.status})`);
        continue;
      }
      const buf = Buffer.from(await resWav.arrayBuffer());
      await fs.writeFile(path.join(DRUMS_OUT_DIR, `${id}.wav`), buf);
      totalBytes += buf.byteLength;
      continue;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(path.join(DRUMS_OUT_DIR, `${id}.ogg`), buf);
    totalBytes += buf.byteLength;
  }

  // Write manifest so AudioEngine knows exact bundled file extensions
  const files = await fs.readdir(DRUMS_OUT_DIR);
  const manifest = {};
  for (const f of files) {
    if (f.endsWith('.ogg') || f.endsWith('.wav')) {
      const key = f.replace(/\.(ogg|wav)$/, '');
      manifest[key] = `/samples/drums/${f}`;
    }
  }
  await fs.writeFile(
    path.join(DRUMS_OUT_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );
  return { count: Object.keys(manifest).length, bytes: totalBytes };
}

async function main() {
  await fs.mkdir(SF_OUT_DIR, { recursive: true });
  await fs.mkdir(DRUMS_OUT_DIR, { recursive: true });

  console.log(`Downloading & optimizing ${INSTRUMENTS.length} real HD FluidR3_GM instruments...`);
  let totalBytes = 0;
  const concurrency = 6;
  for (let i = 0; i < INSTRUMENTS.length; i += concurrency) {
    const batch = INSTRUMENTS.slice(i, i + concurrency);
    const results = await Promise.all(batch.map((name) => downloadInstrument(name)));
    for (const r of results) {
      totalBytes += r.bytes;
    }
    console.log(
      `  [${Math.min(i + concurrency, INSTRUMENTS.length)}/${INSTRUMENTS.length}] total ${(
        totalBytes /
        1024 /
        1024
      ).toFixed(2)} MB`
    );
  }

  console.log('Downloading real studio drum kit samples (LM-2 + TR-808)...');
  const drumStats = await downloadRealDrums();
  console.log(
    `Drums bundled: ${drumStats.count} files (${(drumStats.bytes / 1024).toFixed(0)} KB)`
  );
  console.log(
    `DONE! Total bundled HD sample bank size: ${(
      (totalBytes + drumStats.bytes) /
      1024 /
      1024
    ).toFixed(2)} MB`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
