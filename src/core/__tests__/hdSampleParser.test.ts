import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  base64DataUriToArrayBuffer,
  parseMidiJsSoundfont,
  resolveLocalSoundfontInstrument,
} from '../audio/HdSampleEngine';
import { STARTER_PRESETS } from '../audio/PresetRegistry';

describe('Bundled HD Sample Bank & Parser (100% offline integrity)', () => {
  it('parses every single bundled FluidR3_GM soundfont file into valid MP3 audio buffers', () => {
    const sfDir = path.resolve(process.cwd(), 'public/samples/sf');
    const files = fs.readdirSync(sfDir).filter((f) => f.endsWith('-mp3.js'));
    expect(files.length).toBeGreaterThanOrEqual(48);

    for (const file of files) {
      const text = fs.readFileSync(path.join(sfDir, file), 'utf8');
      const parsed = parseMidiJsSoundfont(text);
      const notes = Object.keys(parsed);
      expect(notes.length, `Expected >= 4 notes in ${file}`).toBeGreaterThanOrEqual(4);

      const firstBuf = new Uint8Array(base64DataUriToArrayBuffer(parsed[notes[0]!]!));
      const isId3 = firstBuf[0] === 0x49 && firstBuf[1] === 0x44 && firstBuf[2] === 0x33;
      const isMp3Sync = firstBuf[0] === 0xff && ((firstBuf[1] ?? 0) & 0xe0) === 0xe0;
      expect(isId3 || isMp3Sync, `Invalid MP3 bytes in ${file}`).toBe(true);
    }
  });

  it('verifies every HD preset in PresetRegistry points to an existing bundled local file', () => {
    const sfDir = path.resolve(process.cwd(), 'public/samples/sf');
    const hdPresets = STARTER_PRESETS.filter((p) => p.engine === 'hd-sample' && p.hdSampleConfig);
    expect(hdPresets.length).toBeGreaterThanOrEqual(75);

    for (const p of hdPresets) {
      const localName = resolveLocalSoundfontInstrument(p.hdSampleConfig!);
      const filePath = path.join(sfDir, `${localName}-mp3.js`);
      expect(fs.existsSync(filePath), `Missing bundled sample file for ${p.id}: ${filePath}`).toBe(true);
    }
  });

  it('verifies all real studio drum samples exist in public/samples/drums', () => {
    const drumDir = path.resolve(process.cwd(), 'public/samples/drums');
    const required = [
      'kick.ogg',
      'snare.ogg',
      'hihatClosed.ogg',
      'hihatOpen.ogg',
      'tomLow.ogg',
      'tomHigh.ogg',
      'crash.ogg',
      'ride.ogg',
      'sub808.ogg',
    ];
    for (const file of required) {
      const p = path.join(drumDir, file);
      expect(fs.existsSync(p), `Missing drum sample ${file}`).toBe(true);
      expect(fs.statSync(p).size).toBeGreaterThan(500);
    }
  });
});
