import { describe, expect, it } from 'vitest';
import { BasicSoundFontLoader } from '../audio/SoundFontLoader';

function writeAscii(view: DataView, offset: number, str: string, padLen?: number): void {
  const len = padLen ?? str.length;
  for (let i = 0; i < len; i += 1) {
    view.setUint8(offset + i, i < str.length ? str.charCodeAt(i) : 0);
  }
}

/** Synthesizes a minimal, specification-compliant binary SoundFont2 (.sf2) RIFF/sfbk buffer. */
function buildSyntheticSf2Buffer(): ArrayBuffer {
  const sampleFrames = 256;
  const smplBytes = sampleFrames * 2;
  const inamStr = 'BBS Test Bank\0';
  const inamSize = inamStr.length + (inamStr.length % 2);
  const infoListSize = 4 + 8 + inamSize;
  const sdtaListSize = 4 + 8 + smplBytes;
  const phdrSize = 38 * 2; // 1 preset + EOP
  const shdrSize = 46 * 2; // 1 sample + EOS
  const pdtaListSize = 4 + 8 + phdrSize + 8 + shdrSize;

  const totalSize = 12 + (8 + infoListSize) + (8 + sdtaListSize) + (8 + pdtaListSize);
  const buf = new ArrayBuffer(totalSize);
  const view = new DataView(buf);

  let o = 0;
  writeAscii(view, o, 'RIFF');
  view.setUint32(o + 4, totalSize - 8, true);
  writeAscii(view, o + 8, 'sfbk');
  o += 12;

  // INFO LIST
  writeAscii(view, o, 'LIST');
  view.setUint32(o + 4, infoListSize, true);
  writeAscii(view, o + 8, 'INFO');
  o += 12;
  writeAscii(view, o, 'INAM');
  view.setUint32(o + 4, inamSize, true);
  writeAscii(view, o + 8, inamStr, inamSize);
  o += 8 + inamSize;

  // sdta LIST
  writeAscii(view, o, 'LIST');
  view.setUint32(o + 4, sdtaListSize, true);
  writeAscii(view, o + 8, 'sdta');
  o += 12;
  writeAscii(view, o, 'smpl');
  view.setUint32(o + 4, smplBytes, true);
  for (let i = 0; i < sampleFrames; i += 1) {
    const val = Math.round(Math.sin((i / sampleFrames) * Math.PI * 4) * 20000);
    view.setInt16(o + 8 + i * 2, val, true);
  }
  o += 8 + smplBytes;

  // pdta LIST
  writeAscii(view, o, 'LIST');
  view.setUint32(o + 4, pdtaListSize, true);
  writeAscii(view, o + 8, 'pdta');
  o += 12;

  // phdr
  writeAscii(view, o, 'phdr');
  view.setUint32(o + 4, phdrSize, true);
  writeAscii(view, o + 8, 'Hero Sine', 20);
  view.setUint16(o + 28, 0, true); // preset
  view.setUint16(o + 30, 0, true); // bank
  writeAscii(view, o + 8 + 38, 'EOP', 20);
  o += 8 + phdrSize;

  // shdr
  writeAscii(view, o, 'shdr');
  view.setUint32(o + 4, shdrSize, true);
  writeAscii(view, o + 8, 'SineZone', 20);
  view.setUint32(o + 28, 0, true); // start
  view.setUint32(o + 32, sampleFrames, true); // end
  view.setUint32(o + 36, 0, true); // startLoop
  view.setUint32(o + 40, sampleFrames, true); // endLoop
  view.setUint32(o + 44, 44100, true); // sampleRate
  view.setUint8(o + 48, 60); // originalPitch C4
  view.setInt8(o + 49, 0); // pitchCorrection
  writeAscii(view, o + 8 + 46, 'EOS', 20);

  return buf;
}

describe('SoundFont2 (.sf2) binary RIFF/sfbk parser', () => {
  it('parses INFO, phdr, shdr and lazily extracts 16-bit PCM zone from sdta/smpl', async () => {
    const loader = new BasicSoundFontLoader();
    const meta = await loader.loadFromArrayBuffer('test.sf2', buildSyntheticSf2Buffer());

    expect(meta.isValidSf2).toBe(true);
    expect(meta.bankName).toBe('BBS Test Bank');
    expect(meta.presetCount).toBe(1);
    expect(meta.sampleCount).toBe(1);

    const bank = loader.getBankDetails(meta.id);
    expect(bank?.presets[0]?.name).toBe('Hero Sine');
    expect(bank?.samples[0]?.originalPitch).toBe(60);

    const extracted = loader.extractSampleZone(meta.id, 0);
    expect(extracted).not.toBeNull();
    expect(extracted!.pcm.length).toBe(256);
    expect(extracted!.sampleRate).toBe(44100);
    expect(extracted!.rootPitch).toBe(60);
    expect(Math.max(...Array.from(extracted!.pcm))).toBeGreaterThan(0.5);
  });

  it('rejects invalid binary payloads cleanly without throwing', async () => {
    const loader = new BasicSoundFontLoader();
    const bad = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).buffer;
    const meta = await loader.loadFromArrayBuffer('broken.sf2', bad);
    expect(meta.isValidSf2).toBe(false);
    expect(loader.getLoadedSoundFonts()).toHaveLength(0);
  });
});
