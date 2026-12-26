import {
  CacheStorage,
  ElectricPiano,
  Mellotron,
  Soundfont,
  SplendidGrandPiano,
} from 'smplr';
import type { HdSampleConfig } from './types';

interface PlayableSmplrInstrument {
  load: Promise<unknown>;
  start: (ev: { note: number; velocity?: number; detune?: number }) => unknown;
  stop: (target?: number | string) => void;
  disconnect: () => void;
}

/**
 * Pure core HD multi-sample engine built on top of `smplr` + persistent browser CacheStorage.
 * - Routes directly into AudioEngine's FxRack -> Glue Compressor -> Tone.Limiter(-1).
 * - Downloads samples on demand and caches them permanently for offline replay.
 * - Keeps an LRU cache of up to 6 active instruments in memory to keep RAM usage crisp.
 */
export class HdSampleEngine {
  private context: AudioContext | null = null;
  private destination: AudioNode | null = null;
  private storage: ReturnType<typeof CacheStorage> | null = null;
  private cache = new Map<string, PlayableSmplrInstrument>();
  private readyIds = new Set<string>();
  private loadingId: string | null = null;
  private lastError: string | null = null;
  private activeId: string | null = null;
  private listeners = new Set<() => void>();

  attach(context: AudioContext, destination: AudioNode): void {
    this.context = context;
    this.destination = destination;
    if (!this.storage) {
      try {
        this.storage = CacheStorage('bbs-hd-samples-v1');
      } catch {
        this.storage = null;
      }
    }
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

  isReady(presetId: string): boolean {
    return this.readyIds.has(presetId) && this.cache.has(presetId);
  }

  async ensureLoaded(presetId: string, config: HdSampleConfig): Promise<boolean> {
    this.activeId = presetId;
    this.lastError = null;

    if (this.cache.has(presetId)) {
      if (this.readyIds.has(presetId)) {
        this.loadingId = null;
        this.emit();
        return true;
      }
    }

    if (!this.context || !this.destination) return false;

    this.loadingId = presetId;
    this.emit();

    try {
      // Trim LRU cache if more than 6 HD instruments are loaded in RAM
      if (this.cache.size >= 6) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey && oldestKey !== presetId) {
          const oldInst = this.cache.get(oldestKey);
          oldInst?.stop();
          oldInst?.disconnect();
          this.cache.delete(oldestKey);
          this.readyIds.delete(oldestKey);
        }
      }

      const common = {
        destination: this.destination,
        volume: config.volume ?? 112,
        ...(this.storage ? { storage: this.storage } : {}),
      };

      let inst: PlayableSmplrInstrument;
      if (config.provider === 'splendid-piano') {
        inst = new SplendidGrandPiano(this.context, common) as unknown as PlayableSmplrInstrument;
      } else if (config.provider === 'electric-piano') {
        inst = new ElectricPiano(this.context, {
          ...common,
          instrument: config.instrument,
        }) as unknown as PlayableSmplrInstrument;
      } else if (config.provider === 'mellotron') {
        inst = new Mellotron(this.context, {
          ...common,
          instrument: config.instrument,
        }) as unknown as PlayableSmplrInstrument;
      } else {
        inst = new Soundfont(this.context, {
          ...common,
          kit: 'MusyngKite',
          instrument: config.instrument,
        }) as unknown as PlayableSmplrInstrument;
      }

      this.cache.set(presetId, inst);
      await inst.load;
      this.readyIds.add(presetId);
      if (this.loadingId === presetId) {
        this.loadingId = null;
      }
      this.emit();
      return true;
    } catch {
      this.cache.delete(presetId);
      this.readyIds.delete(presetId);
      if (this.loadingId === presetId) {
        this.loadingId = null;
      }
      this.lastError = presetId;
      this.emit();
      return false;
    }
  }

  noteOn(presetId: string, midiNote: number, velocity01: number, pitchBendSemitones = 0): boolean {
    if (!this.readyIds.has(presetId)) return false;
    const inst = this.cache.get(presetId);
    if (!inst) return false;
    const vel127 = Math.max(1, Math.min(127, Math.round(velocity01 * 127)));
    inst.start({
      note: midiNote,
      velocity: vel127,
      detune: pitchBendSemitones * 100,
    });
    return true;
  }

  noteOff(presetId: string, midiNote: number): void {
    const inst = this.cache.get(presetId);
    if (!inst) return;
    inst.stop(midiNote);
  }

  releaseAll(): void {
    for (const inst of this.cache.values()) {
      inst.stop();
    }
  }

  getActiveId(): string | null {
    return this.activeId;
  }

  dispose(): void {
    for (const inst of this.cache.values()) {
      inst.stop();
      inst.disconnect();
    }
    this.cache.clear();
    this.readyIds.clear();
    this.loadingId = null;
    this.activeId = null;
    this.context = null;
    this.destination = null;
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}
