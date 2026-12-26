import type { SoundFontLoader, SoundFontMetadata } from './types';

export interface Sf2PresetHeader {
  name: string;
  preset: number;
  bank: number;
  bagIndex: number;
}

export interface Sf2SampleHeader {
  name: string;
  start: number;
  end: number;
  startLoop: number;
  endLoop: number;
  sampleRate: number;
  originalPitch: number;
  pitchCorrection: number;
}

export interface ParsedSoundFontBank {
  metadata: SoundFontMetadata;
  presets: Sf2PresetHeader[];
  samples: Sf2SampleHeader[];
  smplByteOffset: number;
  smplByteLength: number;
  rawBuffer: ArrayBuffer;
}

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
 * Pure TypeScript RIFF/sfbk SoundFont2 (.sf2) binary parser with lazy PCM zone decoding.
 * Extracts INFO (INAM/ISNG), pdta/phdr (presets), pdta/shdr (sample zones),
 * and decodes 16-bit PCM frames from sdta/smpl on demand into Float32Array / AudioBuffer.
 */
export class BasicSoundFontLoader implements SoundFontLoader {
  private loaded = new Map<string, ParsedSoundFontBank>();

  async loadFromArrayBuffer(fileName: string, buffer: ArrayBuffer): Promise<SoundFontMetadata> {
    const view = new DataView(buffer);
    const riffTag = buffer.byteLength >= 12 ? readAscii(view, 0, 4) : '';
    const formType = buffer.byteLength >= 12 ? readAscii(view, 8, 4) : '';
    const isValidSf2 = riffTag === 'RIFF' && formType === 'sfbk';

    let bankName = fileName.replace(/\.sf2$/i, '');
    let soundEngine = 'EMU8000';
    const presets: Sf2PresetHeader[] = [];
    const samples: Sf2SampleHeader[] = [];
    let smplByteOffset = 0;
    let smplByteLength = 0;

    if (isValidSf2) {
      let offset = 12;
      while (offset + 8 <= buffer.byteLength) {
        const chunkId = readAscii(view, offset, 4);
        const chunkSize = view.getUint32(offset + 4, true);
        const chunkEnd = Math.min(buffer.byteLength, offset + 8 + chunkSize);

        if (chunkId === 'LIST' && offset + 12 <= buffer.byteLength) {
          const listType = readAscii(view, offset + 8, 4);
          let subOffset = offset + 12;

          while (subOffset + 8 <= chunkEnd) {
            const subId = readAscii(view, subOffset, 4);
            const subSize = view.getUint32(subOffset + 4, true);
            const dataStart = subOffset + 8;
            const dataEnd = Math.min(chunkEnd, dataStart + subSize);

            if (listType === 'INFO') {
              if (subId === 'INAM') {
                const parsed = readAscii(view, dataStart, subSize);
                if (parsed) bankName = parsed;
              } else if (subId === 'ISNG') {
                const parsed = readAscii(view, dataStart, subSize);
                if (parsed) soundEngine = parsed;
              }
            } else if (listType === 'sdta' && subId === 'smpl') {
              smplByteOffset = dataStart;
              smplByteLength = Math.max(0, dataEnd - dataStart);
            } else if (listType === 'pdta' && subId === 'phdr') {
              // Each phdr record is 38 bytes; last record is EOP sentinel
              for (let p = dataStart; p + 38 <= dataEnd; p += 38) {
                const name = readAscii(view, p, 20);
                if (name === 'EOP') break;
                presets.push({
                  name: name || `Preset ${presets.length + 1}`,
                  preset: view.getUint16(p + 20, true),
                  bank: view.getUint16(p + 22, true),
                  bagIndex: view.getUint16(p + 24, true),
                });
              }
            } else if (listType === 'pdta' && subId === 'shdr') {
              // Each shdr record is 46 bytes; last record is EOS sentinel
              for (let s = dataStart; s + 46 <= dataEnd; s += 46) {
                const name = readAscii(view, s, 20);
                if (name === 'EOS') break;
                const start = view.getUint32(s + 20, true);
                const end = view.getUint32(s + 24, true);
                const startLoop = view.getUint32(s + 28, true);
                const endLoop = view.getUint32(s + 32, true);
                const sampleRate = view.getUint32(s + 36, true) || 44100;
                const originalPitch = view.getUint8(s + 40);
                const pitchCorrection = view.getInt8(s + 41);
                if (end > start) {
                  samples.push({
                    name: name || `Sample ${samples.length + 1}`,
                    start,
                    end,
                    startLoop,
                    endLoop,
                    sampleRate,
                    originalPitch: originalPitch <= 127 ? originalPitch : 60,
                    pitchCorrection,
                  });
                }
              }
            }

            subOffset += 8 + subSize + (subSize % 2);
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
      presetCount: presets.length,
      sampleCount: samples.length,
    };

    if (isValidSf2) {
      this.loaded.set(metadata.id, {
        metadata,
        presets,
        samples,
        smplByteOffset,
        smplByteLength,
        rawBuffer: buffer.slice(0),
      });
    }

    return metadata;
  }

  getLoadedSoundFonts(): SoundFontMetadata[] {
    return Array.from(this.loaded.values()).map((b) => b.metadata);
  }

  getBankDetails(id: string): ParsedSoundFontBank | undefined {
    return this.loaded.get(id);
  }

  /**
   * Lazy on-demand extraction of 16-bit signed PCM frames from sdta/smpl for a single sample zone.
   */
  extractSampleZone(
    sf2Id: string,
    sampleIndex = 0
  ): { pcm: Float32Array; sampleRate: number; rootPitch: number; name: string } | null {
    const bank = this.loaded.get(sf2Id);
    if (!bank || bank.smplByteLength < 2) return null;
    const shdr = bank.samples[sampleIndex];
    if (!shdr) return null;

    const totalFrames = Math.floor(bank.smplByteLength / 2);
    const startFrame = Math.min(totalFrames, shdr.start);
    const endFrame = Math.min(totalFrames, shdr.end);
    const length = Math.max(0, Math.min(44100 * 6, endFrame - startFrame)); // cap at 6s per zone
    if (length === 0) return null;

    const view = new DataView(bank.rawBuffer);
    const pcm = new Float32Array(length);
    for (let i = 0; i < length; i += 1) {
      const bytePos = bank.smplByteOffset + (startFrame + i) * 2;
      if (bytePos + 2 > bank.rawBuffer.byteLength) break;
      pcm[i] = view.getInt16(bytePos, true) / 32768;
    }

    return {
      pcm,
      sampleRate: shdr.sampleRate,
      rootPitch: shdr.originalPitch,
      name: shdr.name,
    };
  }

  unload(id: string): void {
    this.loaded.delete(id);
  }
}
