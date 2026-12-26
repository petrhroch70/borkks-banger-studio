import { describe, expect, it } from 'vitest';
import { buildZipBytes, computeCrc32 } from '../storage/zipWriter';

describe('Pure-TS ZIP Store writer & CRC32', () => {
  it('computes standard IEEE CRC32 for known ASCII test vector "123456789"', () => {
    const bytes = new TextEncoder().encode('123456789');
    expect(computeCrc32(bytes)).toBe(0xcbf43926);
  });

  it('produces valid PKZIP binary with Local Header, Central Directory, and EOCD signatures', () => {
    const zip = buildZipBytes([
      { name: '00_MasterMix.wav', data: new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4]) },
      { name: '01_Drums.wav', data: new Uint8Array([82, 73, 70, 70, 9, 8, 7, 6]) },
    ]);

    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    // Local file header signature PK\x03\x04
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    // End of central directory signature PK\x05\x06 at last 22 bytes
    expect(view.getUint32(zip.length - 22, true)).toBe(0x06054b50);
    // Entry count = 2
    expect(view.getUint16(zip.length - 12, true)).toBe(2);
  });
});
