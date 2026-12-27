import * as Tone from 'tone';
import type { DrumPadSpec, HdSampleConfig, RealDrumKitFolder } from './types';

/**
 * Maps any HD provider/instrument request to our locally bundled MusyngKite / FluidR3_GM
 * multi-sample files inside `public/samples/sf/*.js` (or `public/samples/salamander/*.mp3`
 * for acoustic concert grand pianos). 100% offline, bundled inside .exe and web build.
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

const NOTE_TO_SEMITONE: Readonly<Record<string, number>> = {
  C: 0,
  'C#': 1,
  D: 2,
  'D#': 3,
  E: 4,
  F: 5,
  'F#': 6,
  G: 7,
  'G#': 8,
  A: 9,
  'A#': 10,
  B: 11,
};

function normalizeNoteName(note: string): string {
  const m = /^([A-G]b)(-?\d)$/.exec(note);
  if (!m) return note;
  const sharp = FLAT_TO_SHARP[m[1]!];
  return sharp ? `${sharp}${m[2]}` : note;
}

function noteNameToMidi(note: string): number | null {
  const normalized = normalizeNoteName(note);
  const m = /^([A-G]#?)(-?\d)$/.exec(normalized);
  if (!m) return null;
  const semitone = NOTE_TO_SEMITONE[m[1]!];
  if (semitone === undefined) return null;
  const octave = Number(m[2]);
  return (octave + 1) * 12 + semitone;
}

/**
 * Clean, deterministic parser for our locally bundled MIDI.js soundfont files.
 * Works regardless of trailing commas or whitespace formatting.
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

/**
 * 22 stereo Yamaha C5 Salamander Concert Grand samples (every minor third A1..C7).
 */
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

interface LoadedSampleBank {
  buffers: Map<number, AudioBuffer>;
  midiKeys: number[];
  isPiano: boolean;
  isLongDecay: boolean;
  gainScale: number;
}

interface ActiveSampleVoice {
  source: ReturnType<ReturnType<typeof Tone.getContext>['createBufferSource']>;
  gainNode: ReturnType<ReturnType<typeof Tone.getContext>['createGain']>;
  filterNode: ReturnType<ReturnType<typeof Tone.getContext>['createBiquadFilter']> | null;
  peakGain: number;
  releaseTc: number;
  released: boolean;
  stopTimer: number | null;
}

const PIANO_INSTRUMENTS = new Set([
  'acoustic_grand_piano',
  'bright_acoustic_piano',
  'electric_grand_piano',
  'honkytonk_piano',
  'electric_piano_1',
  'electric_piano_2',
]);

const LONG_DECAY_INSTRUMENTS = new Set([
  'music_box',
  'celesta',
  'orchestral_harp',
  'vibraphone',
  'marimba',
  'glockenspiel',
  'tubular_bells',
  'kalimba',
  'tinkle_bell',
]);

/**
 * Pure audiophile native Web Audio polyphonic multi-sample & real studio drum engine.
 * - Plays decoded stereo AudioBuffers directly via native AudioBufferSourceNode into a
 *   clean Tone.Gain output (routed to FxRack True-Bypass -> masterGain -> Tone.Limiter(-1)).
 * - Zero Tone.Sampler hard exponential cutoffs, zero clipping, natural piano damper release,
 *   velocity-sensitive tonal brightness, and full sustain pedal support!
 */
export class HdSampleEngine {
  private outputBus: Tone.Gain | null = null;
  private banks = new Map<string, LoadedSampleBank>();
  private loadingPromises = new Map<string, Promise<boolean>>();
  private readyIds = new Set<string>();
  private activeVoices = new Map<string, ActiveSampleVoice[]>();
  private drumKits = new Map<RealDrumKitFolder, Map<string, AudioBuffer>>();
  private drumKitLoading = new Set<RealDrumKitFolder>();
  private loadingId: string | null = null;
  private lastError: string | null = null;
  private activeId: string | null = null;
  private listeners = new Set<() => void>();

  attach(destination: Tone.ToneAudioNode): void {
    if (this.outputBus) {
      this.outputBus.disconnect();
      this.outputBus.connect(destination);
      return;
    }
    this.outputBus = new Tone.Gain(1).connect(destination);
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
    return this.readyIds.has(cacheKey) && this.banks.has(cacheKey);
  }

  /** Expose decoded multi-sample bank for 1:1 realistic offline WAV/MP3/Stems rendering. */
  getDecodedBank(cacheKey: string): {
    buffers: Map<number, AudioBuffer>;
    midiKeys: number[];
    isPiano: boolean;
    isLongDecay: boolean;
    gainScale: number;
  } | null {
    return this.banks.get(cacheKey) ?? null;
  }

  /** Expose decoded real studio drum buffer for 1:1 realistic offline rendering. */
  getRealDrumBuffer(
    kind: DrumPadSpec['kind'] | 'sub808',
    kitFolder: RealDrumKitFolder = 'lm2'
  ): AudioBuffer | null {
    const preferred = this.drumKits.get(kitFolder);
    if (kind === 'sub808' && kitFolder === 'lm2') {
      return this.drumKits.get('tr808')?.get('sub808') ?? preferred?.get(kind) ?? null;
    }
    return preferred?.get(kind) ?? this.drumKits.get('lm2')?.get(kind) ?? null;
  }

  private getToneContext() {
    return Tone.getContext();
  }

  private getOutputAudioNode() {
    if (!this.outputBus) return null;
    return this.outputBus.input;
  }

  /** Preload default LM-2 studio kit + TR-808 sub808 on first audio unlock. */
  async loadRealDrums(): Promise<void> {
    await Promise.all([this.loadRealDrumKit('lm2'), this.loadRealDrumKit('tr808')]);
  }

  /** Load any of the 5 locally bundled real drum machine kits into native AudioBuffers. */
  async loadRealDrumKit(kitFolder: RealDrumKitFolder): Promise<void> {
    if (this.drumKits.has(kitFolder) || this.drumKitLoading.has(kitFolder)) return;
    const ctx = this.getToneContext();

    this.drumKitLoading.add(kitFolder);
    try {
      const map = new Map<string, AudioBuffer>();
      await Promise.all(
        DRUM_KINDS.map(async (kind) => {
          try {
            const url = `/samples/drums/${kitFolder}/${kind}.ogg`;
            const res = await fetch(url);
            if (!res.ok) return;
            const arr = await res.arrayBuffer();
            const decoded = await ctx.decodeAudioData(arr);
            map.set(kind, decoded);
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

  /** Play a real bundled studio drum sample directly via native AudioBufferSourceNode. */
  triggerRealDrum(
    kind: DrumPadSpec['kind'] | 'sub808',
    velocity01 = 0.9,
    kitFolder: RealDrumKitFolder = 'lm2'
  ): boolean {
    const ctx = this.getToneContext();
    const outNode = this.getOutputAudioNode();
    if (!outNode) return false;

    const preferredKit = this.drumKits.get(kitFolder);
    const buf =
      kind === 'sub808' && kitFolder === 'lm2'
        ? this.drumKits.get('tr808')?.get('sub808') ?? preferredKit?.get(kind)
        : preferredKit?.get(kind) ?? this.drumKits.get('lm2')?.get(kind);
    if (!buf) return false;

    const startAt = ctx.currentTime + 0.008;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const gain = ctx.createGain();
    const vol = Math.max(0.18, Math.min(1.8, velocity01 * 1.55));
    gain.gain.value = vol;
    gain.gain.setValueAtTime(vol, startAt);

    src.connect(gain);
    gain.connect(outNode);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
    };
    src.start(startAt);
    return true;
  }

  /** Load an instrument directly by cache key (e.g. 'acoustic_grand_piano' or 'electric_bass_pick'). */
  async ensureInstrumentKeyLoaded(cacheKey: string, presetId = cacheKey): Promise<boolean> {
    this.activeId = presetId;
    this.lastError = null;

    if (this.banks.has(cacheKey) && this.readyIds.has(cacheKey)) {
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

    if (!this.outputBus) return false;
    const ctx = this.getToneContext();

    this.loadingId = presetId;
    this.emit();

    const loadTask = (async (): Promise<boolean> => {
      try {
        const buffers = new Map<number, AudioBuffer>();
        const isSalamander = cacheKey === 'acoustic_grand_piano';

        if (isSalamander) {
          const entries = Object.entries(SALAMANDER_NOTES);
          // Decode in small batches of 4 so the laptop audio thread never suffers CPU dropouts
          for (let i = 0; i < entries.length; i += 4) {
            const batch = entries.slice(i, i + 4);
            await Promise.all(
              batch.map(async ([noteName, url]) => {
                const midi = noteNameToMidi(noteName);
                if (midi === null) return;
                try {
                  const res = await fetch(url);
                  if (!res.ok) return;
                  const arr = await res.arrayBuffer();
                  const decoded = await ctx.decodeAudioData(arr);
                  buffers.set(midi, decoded);
                } catch {
                  // Skip individual note failure
                }
              })
            );
            if (i + 4 < entries.length) {
              await new Promise<void>((r) => setTimeout(r, 4));
            }
          }
        } else {
          const res = await fetch(`/samples/sf/${cacheKey}-mp3.js`);
          if (!res.ok) {
            throw new Error(`HTTP ${res.status} loading /samples/sf/${cacheKey}-mp3.js`);
          }
          const jsText = await res.text();
          const noteDataUris = parseMidiJsSoundfont(jsText);

          // Select every 3rd semitone (~28-30 stereo buffers across C1..C7, max ±1 semitone pitch shift).
          // Sounds 100% identical to full 88-note decode while using 3x less RAM/CPU & preventing audio crackles!
          const parsedEntries = Object.entries(noteDataUris)
            .map(([noteName, dataUri]) => ({ midi: noteNameToMidi(noteName), dataUri }))
            .filter((e): e is { midi: number; dataUri: string } => e.midi !== null)
            .sort((a, b) => a.midi - b.midi);

          const selected =
            parsedEntries.length > 34
              ? parsedEntries.filter((_, idx) => idx % 3 === 0 || idx === parsedEntries.length - 1)
              : parsedEntries;

          for (let i = 0; i < selected.length; i += 4) {
            const batch = selected.slice(i, i + 4);
            await Promise.all(
              batch.map(async ({ midi, dataUri }) => {
                try {
                  const arrayBuf = base64DataUriToArrayBuffer(dataUri);
                  const decoded = await ctx.decodeAudioData(arrayBuf);
                  buffers.set(midi, decoded);
                } catch {
                  // Skip single note decode error
                }
              })
            );
            if (i + 4 < selected.length) {
              await new Promise<void>((r) => setTimeout(r, 4));
            }
          }
        }

        if (buffers.size === 0) {
          throw new Error(`No audio buffers decoded for ${cacheKey}`);
        }

        // Trim LRU bank cache if more than 10 instruments are decoded in RAM
        if (this.banks.size >= 10) {
          const oldestKey = this.banks.keys().next().value;
          if (oldestKey && oldestKey !== cacheKey && oldestKey !== 'acoustic_grand_piano') {
            this.banks.delete(oldestKey);
            this.readyIds.delete(oldestKey);
          }
        }

        const midiKeys = Array.from(buffers.keys()).sort((a, b) => a - b);
        this.banks.set(cacheKey, {
          buffers,
          midiKeys,
          isPiano: PIANO_INSTRUMENTS.has(cacheKey),
          isLongDecay: LONG_DECAY_INSTRUMENTS.has(cacheKey),
          gainScale: isSalamander ? 1.9 : 1.7,
        });

        this.readyIds.add(cacheKey);
        this.readyIds.add(presetId);
        if (this.loadingId === presetId) {
          this.loadingId = null;
        }
        this.emit();
        return true;
      } catch (err) {
        this.banks.delete(cacheKey);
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

  async ensureLoaded(presetId: string, config: HdSampleConfig): Promise<boolean> {
    const cacheKey = resolveLocalSoundfontInstrument(config);
    return this.ensureInstrumentKeyLoaded(cacheKey, presetId);
  }

  private findClosestMidi(midiKeys: number[], targetMidi: number): number {
    let best = midiKeys[0]!;
    let bestDist = Math.abs(targetMidi - best);
    for (let i = 1; i < midiKeys.length; i += 1) {
      const candidate = midiKeys[i]!;
      const dist = Math.abs(targetMidi - candidate);
      if (dist < bestDist) {
        best = candidate;
        bestDist = dist;
      }
    }
    return best;
  }

  private spawnVoice(
    cacheKey: string,
    presetId: string,
    midiNote: number,
    velocity01: number,
    pitchBendSemitones = 0,
    autoDurationSec?: number
  ): boolean {
    const bank = this.banks.get(cacheKey);
    const ctx = this.getToneContext();
    const outNode = this.getOutputAudioNode();
    if (!bank || !outNode || bank.midiKeys.length === 0) return false;

    const targetPitch = midiNote + pitchBendSemitones;
    const closestMidi = this.findClosestMidi(bank.midiKeys, targetPitch);
    const audioBuf = bank.buffers.get(closestMidi);
    if (!audioBuf) return false;

    // Safe 8ms lookahead prevents late-start crackles on Windows WASAPI / Chromium audio threads
    const startAt = ctx.currentTime + 0.008;
    const playbackRate = Math.pow(2, (targetPitch - closestMidi) / 12);
    const safeVel = Math.max(0.06, Math.min(1, velocity01));
    // Musical velocity curve with strong, clear loudness for laptop speakers before protective Limiter(-1)
    const targetGain = Math.pow(safeVel, 0.85) * bank.gainScale;

    const source = ctx.createBufferSource();
    source.buffer = audioBuf;
    source.playbackRate.setValueAtTime(playbackRate, startAt);

    const gainNode = ctx.createGain();
    // CRITICAL: Initialize static .value = 0 (never leave default 1.0!) so release never jumps to 1.0!
    gainNode.gain.value = 0;
    gainNode.gain.setValueAtTime(0, startAt);
    gainNode.gain.linearRampToValueAtTime(targetGain, startAt + 0.006);

    // Subtle acoustic tonal warmth: soft hits on piano or Felt Piano gently tame high brightness
    let filterNode: ReturnType<typeof ctx.createBiquadFilter> | null = null;
    const isFelt = presetId === 'voxel-felt-piano';
    if (isFelt) {
      filterNode = ctx.createBiquadFilter();
      filterNode.type = 'lowpass';
      filterNode.frequency.setValueAtTime(2200 + safeVel * 1400, startAt);
      filterNode.Q.setValueAtTime(0.5, startAt);
    } else if (bank.isPiano && safeVel < 0.72) {
      filterNode = ctx.createBiquadFilter();
      filterNode.type = 'lowpass';
      filterNode.frequency.setValueAtTime(3600 + safeVel * 14000, startAt);
      filterNode.Q.setValueAtTime(0.5, startAt);
    }

    if (filterNode) {
      source.connect(filterNode);
      filterNode.connect(gainNode);
    } else {
      source.connect(gainNode);
    }
    gainNode.connect(outNode);

    const releaseTc = bank.isLongDecay ? 0.36 : bank.isPiano ? 0.22 : 0.12;
    const voiceKey = `${cacheKey}:${midiNote}`;

    const voice: ActiveSampleVoice = {
      source,
      gainNode,
      filterNode,
      peakGain: targetGain,
      releaseTc,
      released: false,
      stopTimer: null,
    };

    const cleanupVoice = () => {
      if (voice.stopTimer !== null) {
        window.clearTimeout(voice.stopTimer);
        voice.stopTimer = null;
      }
      try {
        source.disconnect();
        filterNode?.disconnect();
        gainNode.disconnect();
      } catch {
        // ignore already disconnected nodes
      }
      const list = this.activeVoices.get(voiceKey);
      if (list) {
        const idx = list.indexOf(voice);
        if (idx >= 0) list.splice(idx, 1);
        if (list.length === 0) this.activeVoices.delete(voiceKey);
      }
    };

    source.onended = cleanupVoice;

    // Soft voice cap per key (max 4 overlapping strikes on the exact same key)
    const existing = this.activeVoices.get(voiceKey) ?? [];
    if (existing.length >= 4) {
      const oldest = existing.shift();
      if (oldest) this.releaseSingleVoice(oldest, 0.04);
    }
    existing.push(voice);
    this.activeVoices.set(voiceKey, existing);

    source.start(startAt);

    if (autoDurationSec !== undefined) {
      const holdMs = Math.max(60, autoDurationSec * 1000);
      voice.stopTimer = window.setTimeout(() => {
        this.releaseSingleVoice(voice);
      }, holdMs);
    }

    if (!this.readyIds.has(presetId)) {
      this.readyIds.add(presetId);
    }
    return true;
  }

  private releaseSingleVoice(voice: ActiveSampleVoice, customTc?: number): void {
    if (voice.released) return;
    voice.released = true;
    const ctx = this.getToneContext();

    const now = ctx.currentTime + 0.004;
    const tc = customTc ?? voice.releaseTc;
    const param = voice.gainNode.gain as AudioParam & {
      cancelAndHoldAtTime?: (t: number) => AudioParam;
    };
    try {
      if (typeof param.cancelAndHoldAtTime === 'function') {
        param.cancelAndHoldAtTime(now);
      } else {
        param.cancelScheduledValues(now);
        param.setValueAtTime(Math.max(0.0001, voice.peakGain), now);
      }
      param.setTargetAtTime(0.0001, now + 0.002, tc);
      // Stop smoothly after ~5.5 time constants (-48 dB)
      voice.source.stop(now + tc * 5.5 + 0.05);
    } catch {
      // ignore if source already ended
    }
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
    return this.spawnVoice(cacheKey, presetId, midiNote, velocity01, pitchBendSemitones);
  }

  noteOff(config: HdSampleConfig, midiNote: number, _pitchBendSemitones = 0): void {
    const cacheKey = resolveLocalSoundfontInstrument(config);
    const voiceKey = `${cacheKey}:${midiNote}`;
    const list = this.activeVoices.get(voiceKey);
    if (!list || list.length === 0) return;
    for (const voice of list) {
      this.releaseSingleVoice(voice);
    }
  }

  /** Play a timed real HD note (used by Learn Demo/Accompaniment & Jam Companion). */
  triggerKeyNoteDuration(
    cacheKey: string,
    midiNote: number,
    velocity01: number,
    durationSec: number
  ): boolean {
    if (!this.readyIds.has(cacheKey)) return false;
    return this.spawnVoice(cacheKey, cacheKey, midiNote, velocity01, 0, durationSec);
  }

  releaseAll(): void {
    for (const list of this.activeVoices.values()) {
      for (const voice of list) {
        this.releaseSingleVoice(voice, 0.05);
      }
    }
    this.activeVoices.clear();
  }

  getActiveId(): string | null {
    return this.activeId;
  }

  dispose(): void {
    this.releaseAll();
    this.outputBus?.dispose();
    this.outputBus = null;
    this.banks.clear();
    this.loadingPromises.clear();
    this.readyIds.clear();
    this.drumKits.clear();
    this.drumKitLoading.clear();
    this.loadingId = null;
    this.activeId = null;
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}
