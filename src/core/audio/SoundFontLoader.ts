import type { SoundFontLoader, SoundFontMetadata } from './types';

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  const end = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < end; i += 1) {
    const code = view.getUint8(i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  return out.trim();
}

/**
 * SoundFont2 (.sf2) loader skeleton for Phase 1A.
 * Parses RIFF/sfbk container headers and INFO chunks (INAM / ISNG) so .sf2 files can be
 * validated and registered immediately. Full multi-zone sample playback is planned for Step 1B / Phase 4.
 */
export class BasicSoundFontLoader implements SoundFontLoader {
  private loaded = new Map<string, SoundFontMetadata>();

  async loadFromArrayBuffer(fileName: string, buffer: ArrayBuffer): Promise<SoundFontMetadata> {
    const view = new DataView(buffer);
    const riffTag = buffer.byteLength >= 12 ? readAscii(view, 0, 4) : '';
    const formType = buffer.byteLength >= 12 ? readAscii(view, 8, 4) : '';
    const isValidSf2 = riffTag === 'RIFF' && formType === 'sfbk';

    let bankName = fileName.replace(/\.sf2$/i, '');
    let soundEngine = 'EMU8000';

    if (isValidSf2) {
      // Scan top-level INFO LIST subchunks safely
      let offset = 12;
      while (offset + 8 <= buffer.byteLength) {
        const chunkId = readAscii(view, offset, 4);
        const chunkSize = view.getUint32(offset + 4, true);
        if (chunkId === 'LIST' && offset + 12 <= buffer.byteLength) {
          const listType = readAscii(view, offset + 8, 4);
          if (listType === 'INFO') {
            let subOffset = offset + 12;
            const listEnd = Math.min(buffer.byteLength, offset + 8 + chunkSize);
            while (subOffset + 8 <= listEnd) {
              const subId = readAscii(view, subOffset, 4);
              const subSize = view.getUint32(subOffset + 4, true);
              if (subId === 'INAM') {
                const parsed = readAscii(view, subOffset + 8, subSize);
                if (parsed) bankName = parsed;
              } else if (subId === 'ISNG') {
                const parsed = readAscii(view, subOffset + 8, subSize);
                if (parsed) soundEngine = parsed;
              }
              subOffset += 8 + subSize + (subSize % 2);
            }
            break;
          }
        }
        offset += 8 + chunkSize + (chunkSize % 2);
      }
    }

    const metadata: SoundFontMetadata = {
      id: `sf2-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileName,
      bankName,
      soundEngine,
      sizeBytes: buffer.byteLength,
      isValidSf2,
      loadedAt: Date.now(),
    };

    if (isValidSf2) {
      this.loaded.set(metadata.id, metadata);
    }

    return metadata;
  }

  getLoadedSoundFonts(): SoundFontMetadata[] {
    return Array.from(this.loaded.values());
  }

  unload(id: string): void {
    this.loaded.delete(id);
  }
}
