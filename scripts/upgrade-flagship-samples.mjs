import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const SALAMANDER_DIR = path.join(ROOT, 'public', 'samples', 'salamander');
const SF_DIR = path.join(ROOT, 'public', 'samples', 'sf');

const SALAMANDER_NOTES = [
  'A1', 'C2', 'Ds2', 'Fs2',
  'A2', 'C3', 'Ds3', 'Fs3',
  'A3', 'C4', 'Ds4', 'Fs4',
  'A4', 'C5', 'Ds5', 'Fs5',
  'A5', 'C6', 'Ds6', 'Fs6',
  'A6', 'C7',
];

const MUSYNG_KITE_UPGRADES = [
  'distortion_guitar',
  'overdriven_guitar',
  'electric_guitar_clean',
  'electric_guitar_jazz',
  'acoustic_guitar_steel',
  'acoustic_guitar_nylon',
  'electric_guitar_muted',
  'electric_bass_pick',
  'electric_bass_finger',
  'slap_bass_1',
  'acoustic_bass',
  'string_ensemble_1',
  'violin',
  'cello',
  'orchestral_harp',
  'brass_section',
  'trumpet',
  'alto_sax',
  'church_organ',
  'drawbar_organ',
  'rock_organ',
  'electric_piano_1',
  'choir_aahs',
];

async function downloadFile(url, destPath, validator) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (validator && !validator(buf)) {
    throw new Error(`Validation failed for ${url} (${buf.length} bytes)`);
  }
  await fs.writeFile(destPath, buf);
  return buf.length;
}

async function runWithConcurrency(items, concurrency, worker) {
  const results = [];
  let idx = 0;
  const runners = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current]);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  await fs.mkdir(SALAMANDER_DIR, { recursive: true });
  await fs.mkdir(SF_DIR, { recursive: true });

  console.log('1/2 Downloading Yamaha C5 Salamander Concert Grand (22 MP3s)...');
  let salamanderBytes = 0;
  await runWithConcurrency(SALAMANDER_NOTES, 6, async (note) => {
    const url = `https://tonejs.github.io/audio/salamander/${note}.mp3`;
    const dest = path.join(SALAMANDER_DIR, `${note}.mp3`);
    const bytes = await downloadFile(url, dest, (b) => b.length > 5000);
    salamanderBytes += bytes;
    console.log(`  [OK] salamander/${note}.mp3 (${Math.round(bytes / 1024)} KB)`);
  });

  console.log(`\n2/2 Upgrading ${MUSYNG_KITE_UPGRADES.length} flagship instruments to MusyngKite...`);
  let mkBytes = 0;
  let mkOk = 0;
  let mkFailed = 0;

  await runWithConcurrency(MUSYNG_KITE_UPGRADES, 5, async (inst) => {
    const url = `https://gleitz.github.io/midi-js-soundfonts/MusyngKite/${inst}-mp3.js`;
    const dest = path.join(SF_DIR, `${inst}-mp3.js`);
    try {
      const bytes = await downloadFile(url, dest, (b) => {
        const text = b.toString('utf8', 0, Math.min(b.length, 400));
        return b.length > 30000 && text.includes('MIDI.Soundfont');
      });
      mkBytes += bytes;
      mkOk++;
      console.log(`  [OK] MusyngKite/${inst}-mp3.js (${Math.round(bytes / 1024)} KB)`);
    } catch (err) {
      mkFailed++;
      console.warn(`  [WARN] Failed ${inst}: ${err instanceof Error ? err.message : String(err)}`);
    }
  });

  console.log(
    `\nDone! Salamander: ${SALAMANDER_NOTES.length} files (${(salamanderBytes / 1024 / 1024).toFixed(2)} MB), ` +
    `MusyngKite: ${mkOk}/${MUSYNG_KITE_UPGRADES.length} upgraded (${(mkBytes / 1024 / 1024).toFixed(2)} MB, ${mkFailed} failed).`
  );
  if (mkFailed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
