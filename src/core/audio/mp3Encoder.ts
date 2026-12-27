import { Mp3Encoder } from '@breezystack/lamejs';
import type { StudioProject } from './StudioEngine';
import { renderStudioProjectToAudioBuffer, type OfflineSampleProvider } from './wavExporter';

function floatToInt16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const s = Math.max(-1, Math.min(1, input[i] ?? 0));
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return out;
}

/**
 * Encodes any Web Audio AudioBuffer into a standard 192 kbps MP3 Blob directly in the browser.
 */
export function encodeAudioBufferToMp3(buffer: AudioBuffer, kbps = 192): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const encoder = new Mp3Encoder(numChannels, sampleRate, kbps);
  const blockSize = 1152;
  const mp3Chunks: BlobPart[] = [];

  const left = floatToInt16(buffer.getChannelData(0));
  const right = numChannels > 1 ? floatToInt16(buffer.getChannelData(1)) : left;

  for (let i = 0; i < left.length; i += blockSize) {
    const leftSlice = left.subarray(i, i + blockSize);
    const rightSlice = right.subarray(i, i + blockSize);
    const encoded =
      numChannels > 1
        ? encoder.encodeBuffer(leftSlice, rightSlice)
        : encoder.encodeBuffer(leftSlice);
    if (encoded.length > 0) {
      mp3Chunks.push(new Uint8Array(encoded));
    }
  }

  const tail = encoder.flush();
  if (tail.length > 0) {
    mp3Chunks.push(new Uint8Array(tail));
  }

  return new Blob(mp3Chunks, { type: 'audio/mpeg' });
}

/** Offline renders a StudioProject and encodes it directly into a standard 192 kbps MP3 Blob. */
export async function exportStudioProjectToMp3(
  project: StudioProject,
  repeats = 2,
  sampleProvider?: OfflineSampleProvider
): Promise<Blob> {
  const buffer = await renderStudioProjectToAudioBuffer(project, repeats, sampleProvider);
  return encodeAudioBufferToMp3(buffer, 192);
}
