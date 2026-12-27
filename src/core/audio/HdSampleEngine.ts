import * as Tone from 'tone';
import type { DrumPadSpec, HdSampleConfig, RealDrumKitFolder } from './types';

/**
 * Maps any HD provider/instrument request to our locally bundled FluidR3_GM
 * multi-sample files inside `public/samples/sf/*.js` (100% offline, bundled inside .exe).
 */
export function resolveLocalSoundfontInstrument(config: HdSampleConfig): string {
  if (config.provider === 'splendid-piano') return 'acoustic_grand_piano';
  if (config.provider === 'electric-piano') {
    if (config.instrument === 'CP80') return 'electric_grand_piano';
    if (config.instrument === 'WurlitzerEP200') return 'electric_piano_1';
    return 'electric_piano_2';
  }
  if (config.provider === 'mellotron') {
    if (config.instrument.includes('CHOIR')) return 'choir_aahs';
    if (config.instrument.includes('FLUTE')) return 'flute';
    return 'string_ensemble_1';
  }
  return config.instrument;
}

const FLAT_TO_SHARP: Readonly<Record<string, string>> = {
  Db: 'C#',
  Eb: 'D#',
  Gb: 'F#',
  Ab: 'G#',
  Bb: 'A#',
};

function normalizeNoteName(note: string): string {
  const m = /^([A-G]b)(-?\d)$/.exec(note);
  if (!m) return note;
  const sharp = FLAT_TO_SHARP[m[1]!];
  return sharp ? `${sharp}${m[2]}` : note;
}

/**
 * Clean, deterministic parser for our locally bundled MIDI.js FluidR3_GM soundfont files.
 * Works regardless of whether the file has a trailing comma or standard JSON formatting.
 */
export function parseMidiJsSoundfont(source: string): Record<string, string> {
  const assignIdx = source.indexOf('MIDI.Soundfont.');
  const startIdx = source.indexOf('{', assignIdx >= 0 ? assignIdx : 0);
  const endIdx = source.lastIndexOf('}');
  if (startIdx < 0 || endIdx <= startIdx) {
    throw new Error('Invalid MIDI.js Soundfont format');
  }
  const cleanJson = source.slice(startIdx, endIdx + 1).replace(/,\s*}/g, '}');
  const raw = JSON.parse(cleanJson) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' && v.includes(',')) {
      out[normalizeNoteName(k)] = v;
    }
  }
  return out;
}

export function base64DataUriToArrayBuffer(dataUri: string): ArrayBuffer {
  const commaIdx = dataUri.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : dataUri;
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

const SALAMANDER_NOTES: Readonly<Record<string, string>> = {
  A1: '/samples/salamander/A1.mp3',
  C2: '/samples/salamander/C2.mp3',
  'D#2': '/samples/salamander/Ds2.mp3',
  'F#2': '/samples/salamander/Fs2.mp3',
  A2: '/samples/salamander/A2.mp3',
  C3: '/samples/salamander/C3.mp3',
  'D#3': '/samples/salamander/Ds3.mp3',
  'F#3': '/samples/salamander/Fs3.mp3',
  A3: '/samples/salamander/A3.mp3',
  C4: '/samples/salamander/C4.mp3',
  'D#4': '/samples/salamander/Ds4.mp3',
  'F#4': '/samples/salamander/Fs4.mp3',
  A4: '/samples/salamander/A4.mp3',
  C5: '/samples/salamander/C5.mp3',
  'D#5': '/samples/salamander/Ds5.mp3',
  'F#5': '/samples/salamander/Fs5.mp3',
  A5: '/samples/salamander/A5.mp3',
  C6: '/samples/salamander/C6.mp3',
  'D#6': '/samples/salamander/Ds6.mp3',
  'F#6': '/samples/salamander/Fs6.mp3',
  A6: '/samples/salamander/A6.mp3',
  C7: '/samples/salamander/C7.mp3',
};

const DRUM_KINDS: ReadonlyArray<DrumPadSpec['kind'] | 'sub808'> = [
  'kick',
  'snare',
  'hihatClosed',
  'hihatOpen',
  'tomLow',
  'tomHigh',
  'crash',
  'ride',
  'sub808',
];

/**
 * Pure core HD multi-sample & real studio drum engine built natively on Tone.Sampler + Tone.getContext().
 * - Zero third-party parser quirks and zero rawContext/standardized-audio-context mismatches!
 * - Decodes all 118 locally bundled FluidR3_GM real MP3 multi-samples directly into Tone.Sampler
 *   routed through FxRack -> Glue Compressor -> Tone.Limiter(-1).
 * - Decodes all 5 locally bundled real drum machine kits (LM-2, TR-808, Casio-RZ1, MFB-512, Roland CR-8000).
 */
export class HdSampleEngine {
  private destination: Tone.ToneAudioNode | null = null;
  private cache = new Map<string, Tone.Sampler>();
  private loadingPromises = new Map<string, Promise<boolean>>();
  private readyIds = new Set<string>();
  private drumKits = new Map<RealDrumKitFolder, Map<string, Tone.ToneAudioBuffer>>();
  private drumKitLoading = new Set<RealDrumKitFolder>();
  private loadingId: string | null = null;
  private lastError: string | null = null;
  private activeId: string | null = null;
  private listeners = new Set<() => void>();

  attach(destination: Tone.ToneAudioNode): void {
    this.destination = destination;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): {
    loadingPresetId: string | null;
    loadedHdPresetIds: string[];
    hdSampleError: string | null;
  } {
    return {
      loadingPresetId: this.loadingId,
      loadedHdPresetIds: Array.from(this.readyIds),
      hdSampleError: this.lastError,
    };
  }

  isReady(cacheKey: string): boolean {
    return this.readyIds.has(cacheKey) && this.cache.has(cacheKey);
  }

  /** Preload default LM-2 studio kit + TR-808 sub808 on first audio unlock. */
  async loadRealDrums(): Promise<void> {
    await Promise.all([this.loadRealDrumKit('lm2'), this.loadRealDrumKit('tr808')]);
  }

  /** Load any of the 5 locally bundled real drum machine kits into ToneAudioBuffers (~40 KB each). */
  async loadRealDrumKit(kitFolder: RealDrumKitFolder): Promise<void> {
    if (this.drumKits.has(kitFolder) || this.drumKitLoading.has(kitFolder)) return;
    this.drumKitLoading.add(kitFolder);
    try {
      const ctx = Tone.getContext();
      const map = new Map<string, Tone.ToneAudioBuffer>();
      await Promise.all(
        DRUM_KINDS.map(async (kind) => {
          try {
            const url = `/samples/drums/${kitFolder}/${kind}.ogg`;
            const res = await fetch(url);
            if (!res.ok) return;
            const arr = await res.arrayBuffer();
            const decoded = await ctx.decodeAudioData(arr);
            map.set(kind, new Tone.ToneAudioBuffer(decoded));
          } catch {
            // Skip any missing slot
          }
        })
      );
      if (map.size > 0) {
        this.drumKits.set(kitFolder, map);
      }
    } finally {
      this.drumKitLoading.delete(kitFolder);
    }
  }

  /** Play a real bundled studio drum sample directly into FxRack -> Limiter(-1). */
  triggerRealDrum(
    kind: DrumPadSpec['kind'] | 'sub808',
    velocity01 = 0.9,
    kitFolder: RealDrumKitFolder = 'lm2'
  ): boolean {
    if (!this.destination) return false;
    const preferredKit = this.drumKits.get(kitFolder);
    // For the dedicated 808 pad on default LM-2 kit, use authentic TR-808 boom!
    const buf =
      kind === 'sub808' && kitFolder === 'lm2'
        ? this.drumKits.get('tr808')?.get('sub808') ?? preferredKit?.get(kind)
        : preferredKit?.get(kind) ?? this.drumKits.get('lm2')?.get(kind);
    if (!buf || !buf.loaded) return false;

    const gain = new Tone.Gain(Math.max(0.1, Math.min(1.25, velocity01 * 1.1))).connect(
      this.destination
    );
    const src = new Tone.ToneBufferSource({
      url: buf,
      onended: () => {
        src.dispose();
        gain.dispose();
      },
    }).connect(gain);
    src.start(Tone.now());
    return true;
  }

  async ensureLoaded(presetId: string, config: HdSampleConfig): Promise<boolean> {
    this.activeId = presetId;
    this.lastError = null;

    const cacheKey = resolveLocalSoundfontInstrument(config);

    if (this.cache.has(cacheKey) && this.readyIds.has(cacheKey)) {
      this.readyIds.add(presetId);
      if (this.loadingId === presetId) this.loadingId = null;
      this.emit();
      return true;
    }

    const existingPromise = this.loadingPromises.get(cacheKey);
    if (existingPromise) {
      const ok = await existingPromise;
      if (ok) {
        this.readyIds.add(presetId);
        this.emit();
      }
      return ok;
    }

    if (!this.destination) return false;

    this.loadingId = presetId;
    this.emit();

    const loadTask = (async (): Promise<boolean> => {
      try {
        const ctx = Tone.getContext();
        const decodedUrls: Record<string, Tone.ToneAudioBuffer> = {};
        const isSalamander = cacheKey === 'acoustic_grand_piano';

        if (isSalamander) {
          await Promise.all(
            Object.entries(SALAMANDER_NOTES).map(async ([noteName, url]) => {
              try {
                const res = await fetch(url);
                if (!res.ok) return;
                const arrayBuf = await res.arrayBuffer();
                const audioBuf = await ctx.decodeAudioData(arrayBuf);
                decodedUrls[noteName] = new Tone.ToneAudioBuffer(audioBuf);
              } catch {
                // Skip individual note decode failure
              }
            })
          );
        } else {
          const res = await fetch(`/samples/sf/${cacheKey}-mp3.js`);
          if (!res.ok) {
            throw new Error(`HTTP ${res.status} loading /samples/sf/${cacheKey}-mp3.js`);
          }
          const jsText = await res.text();
          const noteDataUris = parseMidiJsSoundfont(jsText);

          await Promise.all(
            Object.entries(noteDataUris).map(async ([noteName, dataUri]) => {
              try {
                const arrayBuf = base64DataUriToArrayBuffer(dataUri);
                const audioBuf = await ctx.decodeAudioData(arrayBuf);
                decodedUrls[noteName] = new Tone.ToneAudioBuffer(audioBuf);
              } catch {
                // Skip any single note decode error without failing the instrument
              }
            })
          );
        }

        if (Object.keys(decodedUrls).length === 0) {
          throw new Error(`No audio buffers decoded for ${cacheKey}`);
        }

        // Trim LRU cache if more than 10 HD instruments are loaded in RAM
        if (this.cache.size >= 10) {
          const oldestKey = this.cache.keys().next().value;
          if (oldestKey && oldestKey !== cacheKey) {
            const oldSampler = this.cache.get(oldestKey);
            oldSampler?.releaseAll();
            oldSampler?.dispose();
            this.cache.delete(oldestKey);
            this.readyIds.delete(oldestKey);
          }
        }

        const sampler = new Tone.Sampler({
          urls: decodedUrls,
          release: isSalamander ? 0.75 : 0.45,
          volume: isSalamander ? 3 : 2,
        }).connect(this.destination!);

        this.cache.set(cacheKey, sampler);
        this.readyIds.add(cacheKey);
        this.readyIds.add(presetId);
        if (this.loadingId === presetId) {
          this.loadingId = null;
        }
        this.emit();
        return true;
      } catch (err) {
        this.cache.delete(cacheKey);
        this.readyIds.delete(cacheKey);
        if (this.loadingId === presetId) {
          this.loadingId = null;
        }
        this.lastError = err instanceof Error ? err.message : presetId;
        this.emit();
        return false;
      } finally {
        this.loadingPromises.delete(cacheKey);
      }
    })();

    this.loadingPromises.set(cacheKey, loadTask);
    return loadTask;
  }

  noteOn(
    presetId: string,
    config: HdSampleConfig,
    midiNote: number,
    velocity01: number,
    pitchBendSemitones = 0
  ): boolean {
    const cacheKey = resolveLocalSoundfontInstrument(config);
    if (!this.readyIds.has(cacheKey)) return false;
    const sampler = this.cache.get(cacheKey);
    if (!sampler) return false;

    const freq = Tone.Frequency(midiNote + pitchBendSemitones, 'midi').toFrequency();
    sampler.triggerAttack(freq, Tone.now(), Math.max(0.08, Math.min(1, velocity01)));
    if (!this.readyIds.has(presetId)) {
      this.readyIds.add(presetId);
    }
    return true;
  }

  noteOff(config: HdSampleConfig, midiNote: number, pitchBendSemitones = 0): void {
    const cacheKey = resolveLocalSoundfontInstrument(config);
    const sampler = this.cache.get(cacheKey);
    if (!sampler) return;
    const freq = Tone.Frequency(midiNote + pitchBendSemitones, 'midi').toFrequency();
    sampler.triggerRelease(freq, Tone.now());
  }

  releaseAll(): void {
    for (const sampler of this.cache.values()) {
      sampler.releaseAll();
    }
  }

  getActiveId(): string | null {
    return this.activeId;
  }

  dispose(): void {
    for (const sampler of this.cache.values()) {
      sampler.releaseAll();
      sampler.dispose();
    }
    for (const kit of this.drumKits.values()) {
      for (const buf of kit.values()) buf.dispose();
    }
    this.cache.clear();
    this.loadingPromises.clear();
    this.readyIds.clear();
    this.drumKits.clear();
    this.drumKitLoading.clear();
    this.loadingId = null;
    this.activeId = null;
    this.destination = null;
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}
