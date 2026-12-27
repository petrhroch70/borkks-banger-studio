import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  base64DataUriToArrayBuffer,
  parseMidiJsSoundfont,
  resolveLocalSoundfontInstrument,
} from '../audio/HdSampleEngine';
import { STARTER_PRESETS } from '../audio/PresetRegistry';

describe('Bundled 100% Real HD Sample Bank & Parser (Zero Synthetic Melodic Presets)', () => {
  it('parses all 118 bundled FluidR3_GM soundfont files into valid MP3 audio buffers', () => {
    const sfDir = path.resolve(process.cwd(), 'public/samples/sf');
    const files = fs.readdirSync(sfDir).filter((f) => f.endsWith('-mp3.js'));
    expect(files.length).toBeGreaterThanOrEqual(118);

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

  it('guarantees ZERO synthetic melodic presets remain and every HD preset has its bundled file', () => {
    const sfDir = path.resolve(process.cwd(), 'public/samples/sf');
    const syntheticLeftovers = STARTER_PRESETS.filter(
      (p) => p.engine === 'standard' || p.engine === 'fm'
    );
    expect(syntheticLeftovers).toHaveLength(0);

    const hdPresets = STARTER_PRESETS.filter((p) => p.engine === 'hd-sample' && p.hdSampleConfig);
    expect(hdPresets.length).toBeGreaterThanOrEqual(170);

    for (const p of hdPresets) {
      const localName = resolveLocalSoundfontInstrument(p.hdSampleConfig!);
      const filePath = path.join(sfDir, `${localName}-mp3.js`);
      expect(fs.existsSync(filePath), `Missing bundled sample file for ${p.id}: ${filePath}`).toBe(true);
    }
  });

  it('verifies all 5 real bundled studio drum kits exist in public/samples/drums/<kit>', () => {
    const drumDir = path.resolve(process.cwd(), 'public/samples/drums');
    const kits = ['lm2', 'tr808', 'rz1', 'mfb512', 'cr8000'];
    const coreHits = ['kick.ogg', 'snare.ogg', 'hihatClosed.ogg', 'hihatOpen.ogg'];
    for (const kit of kits) {
      for (const hit of coreHits) {
        const p = path.join(drumDir, kit, hit);
        expect(fs.existsSync(p), `Missing real drum sample ${kit}/${hit}`).toBe(true);
        expect(fs.statSync(p).size).toBeGreaterThan(500);
      }
    }
  });

  it('verifies all 22 Yamaha C5 Salamander Concert Grand MP3 samples exist and are valid MP3s', () => {
    const salDir = path.resolve(process.cwd(), 'public/samples/salamander');
    const notes = [
      'A1', 'C2', 'Ds2', 'Fs2',
      'A2', 'C3', 'Ds3', 'Fs3',
      'A3', 'C4', 'Ds4', 'Fs4',
      'A4', 'C5', 'Ds5', 'Fs5',
      'A5', 'C6', 'Ds6', 'Fs6',
      'A6', 'C7',
    ];
    for (const note of notes) {
      const p = path.join(salDir, `${note}.mp3`);
      expect(fs.existsSync(p), `Missing Salamander sample ${note}.mp3`).toBe(true);
      const buf = fs.readFileSync(p);
      expect(buf.length).toBeGreaterThan(5000);
      const isId3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33;
      const isMp3Sync = buf[0] === 0xff && ((buf[1] ?? 0) & 0xe0) === 0xe0;
      expect(isId3 || isMp3Sync, `Invalid MP3 header in salamander/${note}.mp3`).toBe(true);
    }
  });
});
