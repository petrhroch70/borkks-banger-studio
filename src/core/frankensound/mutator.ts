import type {
  ChipArpChord,
  FrankenPatch,
  MugWaveType,
  PolyArpMode,
  PolyWaveType,
  StitchLayerBType,
  StitchLfoTarget,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function jitter(current: number, strength: number, min: number, max: number): number {
  const delta = (Math.random() * 2 - 1) * strength;
  return clamp(current + delta, min, max);
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

/**
 * Smart musically-safe mutator ("ZAP IT!").
 * Mutates parameters within safe musical boundaries so output is never silent or painfully harsh.
 */
export function mutatePatch(patch: FrankenPatch, chaosPercent: number): FrankenPatch {
  const strength = clamp(chaosPercent, 10, 100) / 100;
  const next = structuredClone(patch);

  // Common musical envelope & FX parameters with safe floors/ceilings
  next.params.common.attack = jitter(next.params.common.attack, strength * 0.45, 0.004, 0.65);
  next.params.common.decay = jitter(next.params.common.decay, strength * 0.5, 0.1, 0.9);
  next.params.common.sustain = jitter(next.params.common.sustain, strength * 0.5, 0.2, 0.92);
  next.params.common.release = jitter(next.params.common.release, strength * 0.5, 0.08, 0.85);
  next.params.common.filterCutoff = jitter(next.params.common.filterCutoff, strength * 0.6, 0.22, 0.96);
  next.params.common.filterResonance = jitter(next.params.common.filterResonance, strength * 0.45, 0.05, 0.78);
  next.params.common.drive = jitter(next.params.common.drive, strength * 0.55, 0.04, 0.88);
  next.params.common.delay = jitter(next.params.common.delay, strength * 0.45, 0, 0.62);
  next.params.common.reverb = jitter(next.params.common.reverb, strength * 0.45, 0.05, 0.74);
  next.params.common.volume = clamp(next.params.common.volume, 0.62, 0.86);

  switch (next.chassis) {
    case 'mug-61': {
      next.params.mug61.detune = jitter(next.params.mug61.detune, strength * 0.65, 0.05, 0.92);
      next.params.mug61.subMix = jitter(next.params.mug61.subMix, strength * 0.6, 0.1, 0.9);
      next.params.mug61.glide = jitter(next.params.mug61.glide, strength * 0.5, 0, 0.68);
      if (strength > 0.55 && Math.random() < 0.6) {
        const waves: readonly MugWaveType[] = ['sawtooth', 'square', 'triangle', 'fatsawtooth'];
        next.params.mug61.osc1Wave = pickRandom(waves);
        next.params.mug61.osc2Wave = pickRandom(waves);
      }
      break;
    }
    case 'poly-84': {
      next.params.poly84.subMix = jitter(next.params.poly84.subMix, strength * 0.55, 0.05, 0.85);
      next.params.poly84.chorusDepth = jitter(next.params.poly84.chorusDepth, strength * 0.6, 0.1, 0.95);
      if (strength > 0.5 && Math.random() < 0.55) {
        const waves: readonly PolyWaveType[] = ['sawtooth', 'pulse', 'fatsawtooth'];
        next.params.poly84.waveform = pickRandom(waves);
        const modes: readonly PolyArpMode[] = ['up', 'down', 'upDown', 'random'];
        next.params.poly84.arpMode = pickRandom(modes);
        next.params.poly84.arpRate = Math.random() > 0.5 ? '16n' : '8n';
      }
      break;
    }
    case 'iron-fx': {
      next.params.ironFx.harmonicity = jitter(next.params.ironFx.harmonicity, strength * 0.65, 0.08, 0.95);
      next.params.ironFx.modIndex = jitter(next.params.ironFx.modIndex, strength * 0.65, 0.1, 0.92);
      next.params.ironFx.bitcrushBits = jitter(next.params.ironFx.bitcrushBits, strength * 0.55, 0.05, 0.78);
      next.params.ironFx.ringMix = jitter(next.params.ironFx.ringMix, strength * 0.55, 0, 0.75);
      next.params.ironFx.combResonance = jitter(next.params.ironFx.combResonance, strength * 0.55, 0.05, 0.8);
      next.params.ironFx.noiseLevel = jitter(next.params.ironFx.noiseLevel, strength * 0.35, 0, 0.38);
      break;
    }
    case 'chip-8': {
      next.params.chip8.pulseWidth = jitter(next.params.chip8.pulseWidth, strength * 0.7, 0.08, 0.9);
      next.params.chip8.triBassMix = jitter(next.params.chip8.triBassMix, strength * 0.6, 0.1, 0.9);
      next.params.chip8.noiseChannel = jitter(next.params.chip8.noiseChannel, strength * 0.4, 0, 0.45);
      next.params.chip8.chipArpSpeed = jitter(next.params.chip8.chipArpSpeed, strength * 0.6, 0.2, 0.95);
      if (strength > 0.45 && Math.random() < 0.65) {
        const chords: readonly ChipArpChord[] = ['off', 'minor', 'major', 'power', 'dim'];
        next.params.chip8.chipArpChord = pickRandom(chords);
      }
      break;
    }
    case 'stitch': {
      next.params.stitch.abMix = jitter(next.params.stitch.abMix, strength * 0.6, 0.15, 0.85);
      next.params.stitch.lfoRate = jitter(next.params.stitch.lfoRate, strength * 0.6, 0.08, 0.9);
      next.params.stitch.lfoDepth = jitter(next.params.stitch.lfoDepth, strength * 0.6, 0.05, 0.82);
      if (strength > 0.55 && Math.random() < 0.6) {
        const bTypes: readonly StitchLayerBType[] = ['fm', 'fuzz-saw', 'pwm-square'];
        const targets: readonly StitchLfoTarget[] = ['filter', 'pitch', 'amp'];
        next.params.stitch.layerBType = pickRandom(bTypes);
        next.params.stitch.lfoTarget = pickRandom(targets);
      }
      break;
    }
  }

  return next;
}

/**
 * Bounded Undo/Redo history stack (minimum 15 steps; configured to 25).
 */
export class PatchHistory {
  private past: FrankenPatch[] = [];
  private future: FrankenPatch[] = [];
  private readonly maxEntries: number;

  constructor(maxEntries = 25) {
    this.maxEntries = maxEntries;
  }

  push(snapshot: FrankenPatch): void {
    this.past.push(structuredClone(snapshot));
    if (this.past.length > this.maxEntries) {
      this.past.shift();
    }
    this.future = [];
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  undo(current: FrankenPatch): FrankenPatch | null {
    const prev = this.past.pop();
    if (!prev) return null;
    this.future.push(structuredClone(current));
    return structuredClone(prev);
  }

  redo(current: FrankenPatch): FrankenPatch | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(structuredClone(current));
    return structuredClone(next);
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }
}
