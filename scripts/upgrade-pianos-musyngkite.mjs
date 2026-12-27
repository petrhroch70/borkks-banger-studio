import fs from 'node:fs/promises';
import path from 'node:path';

const SF_DIR = path.join(process.cwd(), 'public', 'samples', 'sf');

const EXTRA_MUSYNG_KITE = [
  'acoustic_grand_piano',
  'bright_acoustic_piano',
  'electric_grand_piano',
  'honkytonk_piano',
  'electric_piano_2',
  'harpsichord',
  'clavinet',
  'celesta',
  'music_box',
  'vibraphone',
  'marimba',
  'flute',
  'french_horn',
  'pizzicato_strings',
  'timpani',
];

async function run() {
  let ok = 0;
  let failed = 0;
  const queue = [...EXTRA_MUSYNG_KITE];

  const workers = Array.from({ length: 5 }, async () => {
    while (queue.length > 0) {
      const inst = queue.shift();
      if (!inst) break;
      const url = `https://gleitz.github.io/midi-js-soundfonts/MusyngKite/${inst}-mp3.js`;
      const dest = path.join(SF_DIR, `${inst}-mp3.js`);
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const head = buf.toString('utf8', 0, Math.min(buf.length, 400));
        if (buf.length < 30000 || !head.includes('MIDI.Soundfont')) {
          throw new Error(`Invalid file (${buf.length} B)`);
        }
        await fs.writeFile(dest, buf);
        ok++;
        console.log(`  [OK] MusyngKite/${inst}-mp3.js (${Math.round(buf.length / 1024)} KB)`);
      } catch (err) {
        failed++;
        console.warn(`  [WARN] ${inst}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  });

  await Promise.all(workers);
  console.log(`\nUpgraded ${ok}/${EXTRA_MUSYNG_KITE.length} piano/keys/orchestra instruments (${failed} failed).`);
  if (failed > 0) process.exitCode = 1;
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
