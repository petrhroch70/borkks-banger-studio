import { Midi } from '@tonejs/midi';
import * as Tone from 'tone';
import { encodeAudioBufferToMp3 } from '../audio/mp3Encoder';
import { encodeAudioBufferToWav } from '../audio/wavExporter';
import { decodePatchFromUrlParam } from '../viral/patchCard';
import {
  createBaseFrankenParams,
  type FrankenChassisId,
  type FrankenPatch,
} from './types';

const VALID_CHASSIS = new Set<FrankenChassisId>([
  'mug-61',
  'poly-84',
  'iron-fx',
  'chip-8',
  'stitch',
]);

/** Export a Frankensound patch as a portable `.bbsfranken` / `.json` file. */
export function exportFrankenPatchToJson(patch: FrankenPatch): Blob {
  const payload = {
    format: 'bbs-franken-patch',
    version: 1,
    exportedAt: new Date().toISOString(),
    patch,
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

/** Import a Frankensound patch from `.bbsfranken`, `.json`, or a shared `?patch=...` URL/token. */
export function importFrankenPatchFromText(text: string): FrankenPatch | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Allow pasting a full share URL or raw ?patch=... token directly
  if (trimmed.includes('patch=')) {
    const match = /[?&]patch=([A-Za-z0-9\-_]+)/.exec(trimmed);
    if (match?.[1]) {
      return decodePatchFromUrlParam(match[1]);
    }
  }

  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const candidate =
      parsed.format === 'bbs-franken-patch' && parsed.patch
        ? (parsed.patch as Record<string, unknown>)
        : parsed;

    if (!candidate || typeof candidate.chassis !== 'string') return null;
    if (!VALID_CHASSIS.has(candidate.chassis as FrankenChassisId)) return null;

    const defaults = createBaseFrankenParams();
    const rawParams = (candidate.params ?? {}) as Record<string, Record<string, unknown>>;

    return {
      version: 1,
      id: `imp-fs-${Date.now().toString(36)}`,
      name:
        typeof candidate.name === 'string' && candidate.name.trim()
          ? candidate.name.trim().slice(0, 48)
          : 'Imported Patch',
      author:
        typeof candidate.author === 'string' && candidate.author.trim()
          ? candidate.author.trim().slice(0, 32)
          : 'Guest',
      chassis: candidate.chassis as FrankenChassisId,
      genre: (typeof candidate.genre === 'string' ? candidate.genre : 'Game OST') as FrankenPatch['genre'],
      isFactory: false,
      createdAt: Date.now(),
      params: {
        common: { ...defaults.common, ...(rawParams.common ?? {}) },
        mug61: { ...defaults.mug61, ...(rawParams.mug61 ?? {}) },
        poly84: { ...defaults.poly84, ...(rawParams.poly84 ?? {}) },
        ironFx: { ...defaults.ironFx, ...(rawParams.ironFx ?? {}) },
        chip8: { ...defaults.chip8, ...(rawParams.chip8 ?? {}) },
        stitch: { ...defaults.stitch, ...(rawParams.stitch ?? {}) },
      },
    };
  } catch {
    return null;
  }
}

/** Export a ready-to-use MIDI demo riff (.mid) labeled with the Frankensound patch name. */
export function exportFrankenPatchToMidi(patch: FrankenPatch): Blob {
  const midi = new Midi();
  midi.name = patch.name || 'Frankensound Riff';
  midi.header.setTempo(130);
  const track = midi.addTrack();
  track.name = `${patch.name} (${patch.chassis.toUpperCase()})`;

  const riff = [52, 55, 57, 59, 64, 59, 57, 55, 52, 55, 60, 59, 57, 55, 50, 52];
  const stepSec = 60 / 130 / 2;
  riff.forEach((note, idx) => {
    track.addNote({
      midi: note,
      time: idx * stepSec,
      duration: stepSec * 0.85,
      velocity: 0.86,
    });
  });

  const raw = midi.toArray();
  const copy = new Uint8Array(raw.byteLength);
  copy.set(raw);
  return new Blob([copy.buffer], { type: 'audio/midi' });
}

/**
 * Offline renders a Frankensound patch (either a clean C4 one-shot sample or a 4-second demo riff)
 * through its chassis oscillator, filter, drive, delay & reverb, capped by Tone.Limiter(-1).
 */
export async function renderFrankenPatchToAudioBuffer(
  patch: FrankenPatch,
  mode: 'note' | 'riff' = 'riff'
): Promise<AudioBuffer> {
  const durationSec = mode === 'note' ? 3.2 : 4.4;
  const c = patch.params.common;

  const rendered = await Tone.Offline(() => {
    const limiter = new Tone.Limiter(-1).toDestination();
    const reverb = new Tone.Reverb({ decay: 1.4 + c.reverb * 3.5, wet: c.reverb * 0.65 }).connect(
      limiter
    );
    const delay = new Tone.FeedbackDelay({
      delayTime: '8n',
      feedback: 0.25 + c.delay * 0.35,
      wet: c.delay * 0.5,
    }).connect(reverb);
    const drive = new Tone.Distortion({
      distortion: 0.1 + c.drive * 0.88,
      wet: c.drive > 0.04 ? Math.min(1, 0.3 + c.drive * 0.7) : 0,
    }).connect(delay);
    const filter = new Tone.Filter({
      type: 'lowpass',
      frequency: 120 * Math.pow(130, c.filterCutoff),
      Q: 0.8 + c.filterResonance * 10,
    }).connect(drive);

    const env = {
      attack: 0.005 + c.attack * 0.6,
      decay: 0.08 + c.decay * 1.1,
      sustain: Math.max(0.12, c.sustain),
      release: 0.1 + c.release * 1.4,
    };

    const oscType =
      patch.chassis === 'mug-61'
        ? patch.params.mug61.osc1Wave
        : patch.chassis === 'poly-84'
          ? patch.params.poly84.waveform
          : patch.chassis === 'chip-8'
            ? 'square'
            : 'fatsawtooth';

    const synth =
      patch.chassis === 'iron-fx'
        ? new Tone.PolySynth(Tone.FMSynth, {
            harmonicity: 0.5 + patch.params.ironFx.harmonicity * 7,
            modulationIndex: 2 + patch.params.ironFx.modIndex * 24,
            envelope: env,
            volume: -6,
          }).connect(filter)
        : new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: oscType } as never,
            envelope: env,
            volume: -6,
          }).connect(filter);

    if (mode === 'note') {
      synth.triggerAttackRelease(Tone.Frequency(60, 'midi').toFrequency(), 1.6, 0.08, 0.9);
    } else {
      const notes = [52, 55, 57, 59, 64, 59, 57, 55, 52, 57, 59, 64];
      notes.forEach((n, i) => {
        synth.triggerAttackRelease(
          Tone.Frequency(n, 'midi').toFrequency(),
          0.22,
          0.08 + i * 0.25,
          0.86
        );
      });
    }
  }, durationSec);

  const buf = rendered.get();
  if (!buf) {
    throw new Error('Failed to render Frankensound audio');
  }
  return buf;
}

export async function exportFrankenPatchToWav(
  patch: FrankenPatch,
  mode: 'note' | 'riff' = 'riff'
): Promise<Blob> {
  const buf = await renderFrankenPatchToAudioBuffer(patch, mode);
  return encodeAudioBufferToWav(buf);
}

export async function exportFrankenPatchToMp3(
  patch: FrankenPatch,
  mode: 'note' | 'riff' = 'riff'
): Promise<Blob> {
  const buf = await renderFrankenPatchToAudioBuffer(patch, mode);
  return encodeAudioBufferToMp3(buf, 192);
}
