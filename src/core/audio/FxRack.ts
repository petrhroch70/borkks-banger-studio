import * as Tone from 'tone';
import type { FxModuleId, FxRackState } from './types';

export const DEFAULT_FX_RACK_STATE: FxRackState = {
  filter: {
    id: 'filter',
    enabled: false, // Clean dry bypass by default so real acoustic instruments sound pure & natural
    amount: 0.95,
    secondary: 0.05,
  },
  drive: {
    id: 'drive',
    enabled: false,
    amount: 0.45,
    secondary: 0.65, // wet mix
  },
  delay: {
    id: 'delay',
    enabled: false,
    amount: 0.28, // wet
    secondary: 0.35, // feedback
  },
  reverb: {
    id: 'reverb',
    enabled: false, // Clean dry by default; warm studio Reverb available on 1 click
    amount: 0.22,
    secondary: 0.55,
  },
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function normalizedToCutoffHz(amount: number): number {
  // Exponential mapping: 120 Hz .. 18000 Hz
  const minHz = 120;
  const maxHz = 18000;
  return minHz * Math.pow(maxHz / minHz, clamp01(amount));
}

/**
 * 4-module real-time FX chain built on Tone.js:
 * Input -> Filter -> Fuzz/Metal Drive -> Stereo Delay -> Space Reverb -> Output
 * Every module exposes a normalized 0..1 primary amount directly bindable via MIDI Learn.
 */
export class FxRack {
  readonly input: Tone.Gain;
  readonly output: Tone.Gain;

  private readonly filter: Tone.Filter;
  private readonly drive: Tone.Distortion;
  private readonly delay: Tone.PingPongDelay;
  private readonly reverb: Tone.Reverb;
  private state: FxRackState;

  constructor(initialState: FxRackState = DEFAULT_FX_RACK_STATE) {
    this.state = structuredClone(initialState);

    this.input = new Tone.Gain(1);
    this.filter = new Tone.Filter({
      type: 'lowpass',
      frequency: 20000,
      Q: 0.7,
      rolloff: -24,
    });
    this.drive = new Tone.Distortion({
      distortion: 0.5,
      oversample: '2x',
      wet: 0,
    });
    this.delay = new Tone.PingPongDelay({
      delayTime: '8n',
      feedback: 0.35,
      wet: 0,
    });
    this.reverb = new Tone.Reverb({
      decay: 2.4,
      preDelay: 0.015,
      wet: 0,
    });
    this.output = new Tone.Gain(1);

    this.input.chain(this.filter, this.drive, this.delay, this.reverb, this.output);
    this.applyAll();
  }

  getState(): FxRackState {
    return structuredClone(this.state);
  }

  setModuleEnabled(id: FxModuleId, enabled: boolean): FxRackState {
    this.state[id] = { ...this.state[id], enabled };
    this.applyModule(id);
    return this.getState();
  }

  setModuleAmount(id: FxModuleId, amount: number): FxRackState {
    const safe = clamp01(amount);
    this.state[id] = { ...this.state[id], amount: safe };
    // Auto-enable non-filter modules when user moves MIDI Learn knob above subtle threshold
    if (id !== 'filter' && safe > 0.02 && !this.state[id].enabled) {
      this.state[id].enabled = true;
    }
    this.applyModule(id);
    return this.getState();
  }

  setModuleSecondary(id: FxModuleId, secondary: number): FxRackState {
    this.state[id] = { ...this.state[id], secondary: clamp01(secondary) };
    this.applyModule(id);
    return this.getState();
  }

  /** Apply relative delta (e.g. from SMK-25 MINI 360° encoder). */
  nudgeModuleAmount(id: FxModuleId, deltaSteps: number): FxRackState {
    const next = clamp01(this.state[id].amount + deltaSteps * 0.03);
    return this.setModuleAmount(id, next);
  }

  reset(): FxRackState {
    this.state = structuredClone(DEFAULT_FX_RACK_STATE);
    this.applyAll();
    return this.getState();
  }

  dispose(): void {
    this.input.dispose();
    this.filter.dispose();
    this.drive.dispose();
    this.delay.dispose();
    this.reverb.dispose();
    this.output.dispose();
  }

  private applyAll(): void {
    this.applyModule('filter');
    this.applyModule('drive');
    this.applyModule('delay');
    this.applyModule('reverb');
  }

  private applyModule(id: FxModuleId): void {
    const mod = this.state[id];
    switch (id) {
      case 'filter': {
        const cutoff = mod.enabled ? normalizedToCutoffHz(mod.amount) : 20000;
        const q = mod.enabled ? 0.7 + mod.secondary * 10 : 0.7;
        this.filter.frequency.rampTo(cutoff, 0.02);
        this.filter.Q.rampTo(q, 0.02);
        break;
      }
      case 'drive': {
        this.drive.distortion = 0.1 + mod.amount * 0.9;
        this.drive.wet.rampTo(mod.enabled ? 0.15 + mod.secondary * 0.85 : 0, 0.02);
        break;
      }
      case 'delay': {
        this.delay.feedback.rampTo(0.1 + mod.secondary * 0.68, 0.03);
        this.delay.wet.rampTo(mod.enabled ? mod.amount * 0.75 : 0, 0.02);
        break;
      }
      case 'reverb': {
        this.reverb.decay = 0.8 + mod.secondary * 4.5;
        this.reverb.wet.rampTo(mod.enabled ? mod.amount * 0.75 : 0, 0.02);
        break;
      }
    }
  }
}
