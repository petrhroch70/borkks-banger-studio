import * as Tone from 'tone';
import type { FxModuleId, FxRackState } from './types';

export const DEFAULT_FX_RACK_STATE: FxRackState = {
  filter: {
    id: 'filter',
    enabled: false, // Clean True-Bypass by default so real acoustic instruments sound 100% pure
    amount: 0.95,
    secondary: 0.05,
  },
  drive: {
    id: 'drive',
    enabled: false,
    amount: 0.45,
    secondary: 0.65,
  },
  delay: {
    id: 'delay',
    enabled: false,
    amount: 0.28,
    secondary: 0.35,
  },
  reverb: {
    id: 'reverb',
    enabled: false,
    amount: 0.22,
    secondary: 0.55,
  },
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function normalizedToCutoffHz(amount: number): number {
  const minHz = 120;
  const maxHz = 18000;
  return minHz * Math.pow(maxHz / minHz, clamp01(amount));
}

/**
 * 4-module real-time FX chain with audiophile TRUE-BYPASS:
 * - When all 4 modules are OFF (default), audio flows directly `input -> output` with ZERO
 *   filters, ZERO CrossFade panner coloration, and ZERO phase shift!
 * - The moment the user enables any module (Filter, Drive, Delay, Reverb), the FX chain is
 *   lazily instantiated and routed cleanly without clicks.
 */
export class FxRack {
  readonly input: Tone.Gain;
  readonly output: Tone.Gain;

  private filter: Tone.Filter | null = null;
  private drive: Tone.Distortion | null = null;
  private delay: Tone.PingPongDelay | null = null;
  private reverb: Tone.Reverb | null = null;
  private chainActive = false;
  private state: FxRackState;

  constructor(initialState: FxRackState = DEFAULT_FX_RACK_STATE) {
    this.state = structuredClone(initialState);
    this.input = new Tone.Gain(1);
    this.output = new Tone.Gain(1);

    // Pure wire True-Bypass by default
    this.input.connect(this.output);
    this.syncRouting();
  }

  getState(): FxRackState {
    return structuredClone(this.state);
  }

  setModuleEnabled(id: FxModuleId, enabled: boolean): FxRackState {
    this.state[id] = { ...this.state[id], enabled };
    this.syncRouting();
    this.applyModule(id);
    return this.getState();
  }

  setModuleAmount(id: FxModuleId, amount: number): FxRackState {
    const safe = clamp01(amount);
    this.state[id] = { ...this.state[id], amount: safe };
    if (id !== 'filter' && safe > 0.02 && !this.state[id].enabled) {
      this.state[id].enabled = true;
    }
    this.syncRouting();
    this.applyModule(id);
    return this.getState();
  }

  setModuleSecondary(id: FxModuleId, secondary: number): FxRackState {
    this.state[id] = { ...this.state[id], secondary: clamp01(secondary) };
    this.syncRouting();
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
    this.syncRouting();
    this.applyAll();
    return this.getState();
  }

  dispose(): void {
    this.input.dispose();
    this.filter?.dispose();
    this.drive?.dispose();
    this.delay?.dispose();
    this.reverb?.dispose();
    this.output.dispose();
    this.filter = null;
    this.drive = null;
    this.delay = null;
    this.reverb = null;
    this.chainActive = false;
  }

  private anyEnabled(): boolean {
    return (
      this.state.filter.enabled ||
      this.state.drive.enabled ||
      this.state.delay.enabled ||
      this.state.reverb.enabled
    );
  }

  private ensureFxNodes(): void {
    if (this.filter) return;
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
    this.filter.chain(this.drive, this.delay, this.reverb, this.output);
  }

  private syncRouting(): void {
    const needFx = this.anyEnabled();
    if (needFx === this.chainActive) return;

    try {
      this.input.disconnect();
    } catch {
      // ignore disconnect errors
    }

    if (needFx) {
      this.ensureFxNodes();
      this.input.connect(this.filter!);
      this.chainActive = true;
      this.applyAll();
    } else {
      this.input.connect(this.output);
      this.chainActive = false;
    }
  }

  private applyAll(): void {
    if (!this.chainActive) return;
    this.applyModule('filter');
    this.applyModule('drive');
    this.applyModule('delay');
    this.applyModule('reverb');
  }

  private applyModule(id: FxModuleId): void {
    if (!this.chainActive || !this.filter || !this.drive || !this.delay || !this.reverb) return;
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
