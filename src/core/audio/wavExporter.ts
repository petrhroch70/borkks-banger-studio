import * as Tone from 'tone';
import type { StudioProject } from './StudioEngine';

/**
 * Encodes an AudioBuffer into a standard 16-bit PCM stereo/mono RIFF WAVE Blob.
 */
export function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // 16-bit
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch += 1) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i += 1) {
    for (let ch = 0; ch < numChannels; ch += 1) {
      const sample = Math.max(-1, Math.min(1, channels[ch]![i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export interface OfflineSampleProvider {
  getNoteBuffer: (
    instrumentId: string,
    midiNote: number
  ) => { buffer: AudioBuffer; playbackRate: number; gainScale: number; releaseSec: number } | null;
  getDrumBuffer: (instrumentId: string, midiNote: number) => AudioBuffer | null;
}

/**
 * Offline renders active clips of a StudioProject into a clean AudioBuffer
 * routed through a -1 dBFS hard limiter (shared by WAV, MP3, and Stems exporters).
 * Uses genuine decoded HD multi-samples & real studio drums whenever available!
 */
export async function renderStudioProjectToAudioBuffer(
  project: StudioProject,
  repeats = 2,
  sampleProvider?: OfflineSampleProvider
): Promise<AudioBuffer> {
  const stepSec = 60 / Math.max(60, project.bpm) / 4;
  const totalSteps = project.loopBars * 16;
  const durationSec = Math.max(2, totalSteps * stepSec * repeats + 0.9);

  const rendered = await Tone.Offline((offlineCtx) => {
    const limiter = new Tone.Limiter(-1).toDestination();
    const anySolo = project.tracks.some((tr) => tr.solo);
    const rawCtx = offlineCtx.rawContext;

    for (const track of project.tracks) {
      if (track.muted || (anySolo && !track.solo)) continue;
      if (track.activeClipIndex === null) continue;
      const clip = track.clips[track.activeClipIndex];
      if (!clip || clip.notes.length === 0) continue;

      const trackGain = new Tone.Gain(track.volume * 0.95).connect(limiter);
      const isDrumTrack = track.index === 0 || track.instrumentId.includes('kit');

      if (isDrumTrack) {
        let fallbackKick: Tone.MembraneSynth | null = null;
        let fallbackSnare: Tone.NoiseSynth | null = null;
        let fallbackHat: Tone.NoiseSynth | null = null;

        for (let rep = 0; rep < repeats; rep += 1) {
          const baseSec = rep * totalSteps * stepSec;
          for (const n of clip.notes) {
            const t = baseSec + (n.startStep % totalSteps) * stepSec;
            const realBuf = sampleProvider?.getDrumBuffer(track.instrumentId, n.midi);
            if (realBuf) {
              const src = rawCtx.createBufferSource();
              src.buffer = realBuf;
              const g = rawCtx.createGain();
              g.gain.setValueAtTime(Math.max(0.15, Math.min(1.5, n.velocity * 1.25)), t);
              src.connect(g);
              g.connect(trackGain.input as unknown as AudioNode);
              src.start(t);
            } else {
              if (!fallbackKick) {
                fallbackKick = new Tone.MembraneSynth({ volume: -4 }).connect(trackGain);
                fallbackSnare = new Tone.NoiseSynth({
                  envelope: { attack: 0.004, decay: 0.14, sustain: 0, release: 0.05 },
                  volume: -10,
                }).connect(trackGain);
                const hatFilter = new Tone.Filter({ type: 'highpass', frequency: 7500 }).connect(trackGain);
                fallbackHat = new Tone.NoiseSynth({
                  noise: { type: 'white' },
                  envelope: { attack: 0.003, decay: 0.045, sustain: 0, release: 0.02 },
                  volume: -14,
                }).connect(hatFilter);
              }
              if (n.midi <= 36) fallbackKick.triggerAttackRelease('C1', '8n', t, n.velocity);
              else if (n.midi <= 40) fallbackSnare!.triggerAttackRelease('16n', t, n.velocity);
              else fallbackHat!.triggerAttackRelease('32n', t, n.velocity * 0.7);
            }
          }
        }
      } else {
        let fallbackSynth: Tone.PolySynth<Tone.Synth> | null = null;

        for (let rep = 0; rep < repeats; rep += 1) {
          const baseSec = rep * totalSteps * stepSec;
          for (const n of clip.notes) {
            const t = baseSec + (n.startStep % totalSteps) * stepSec;
            const dur = Math.max(0.06, n.durationSteps * stepSec);
            const hdNote = sampleProvider?.getNoteBuffer(track.instrumentId, n.midi);

            if (hdNote) {
              const src = rawCtx.createBufferSource();
              src.buffer = hdNote.buffer;
              src.playbackRate.setValueAtTime(hdNote.playbackRate, t);
              const g = rawCtx.createGain();
              const peak = Math.pow(Math.max(0.08, Math.min(1, n.velocity)), 0.85) * hdNote.gainScale;
              g.gain.setValueAtTime(0, t);
              g.gain.linearRampToValueAtTime(peak, t + 0.006);
              g.gain.setValueAtTime(peak, t + dur);
              g.gain.exponentialRampToValueAtTime(0.0001, t + dur + hdNote.releaseSec);
              src.connect(g);
              g.connect(trackGain.input as unknown as AudioNode);
              src.start(t);
              src.stop(t + dur + hdNote.releaseSec + 0.04);
            } else {
              if (!fallbackSynth) {
                const oscType: Tone.ToneOscillatorType =
                  track.index === 1
                    ? 'sawtooth'
                    : track.index === 2
                      ? 'triangle'
                      : track.index === 3
                        ? 'sawtooth'
                        : 'square';
                fallbackSynth = new Tone.PolySynth(Tone.Synth, {
                  oscillator: { type: oscType },
                  envelope: { attack: 0.008, decay: 0.25, sustain: 0.45, release: 0.25 },
                  volume: -10,
                }).connect(trackGain);
              }
              const freq = Tone.Frequency(n.midi, 'midi').toFrequency();
              fallbackSynth.triggerAttackRelease(freq, dur, t, n.velocity);
            }
          }
        }
      }
    }
  }, durationSec);

  const audioBuf = rendered.get();
  if (!audioBuf) {
    throw new Error('Failed to render offline audio buffer');
  }
  return audioBuf;
}

/**
 * Offline renders active clips of a StudioProject into a clean 16-bit PCM WAV Blob
 * routed through a -1 dBFS hard limiter.
 */
export async function exportStudioProjectToWav(
  project: StudioProject,
  repeats = 2,
  sampleProvider?: OfflineSampleProvider
): Promise<Blob> {
  const audioBuf = await renderStudioProjectToAudioBuffer(project, repeats, sampleProvider);
  return encodeAudioBufferToWav(audioBuf);
}
