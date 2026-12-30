import { resolveMidiProfile } from './profiles';
import type { MidiAdapter, MidiDeviceInfo, RawMidiMessage } from './types';

interface NativeMidiDeviceDto {
  id: string;
  name: string;
  direction: 'input' | 'output';
}

interface NativeMidiPayloadDto {
  deviceId: string;
  deviceName: string;
  data: number[];
}

interface TauriEventBridge {
  listen: <T>(event: string, handler: (ev: { payload: T }) => void) => Promise<() => void>;
}

interface TauriCoreBridge {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

function getTauriBridges(): { core: TauriCoreBridge; event: TauriEventBridge } | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    __TAURI__?: {
      core?: TauriCoreBridge;
      event?: TauriEventBridge;
    };
  };
  if (w.__TAURI__?.core?.invoke && w.__TAURI__?.event?.listen) {
    return { core: w.__TAURI__.core, event: w.__TAURI__.event };
  }
  return null;
}

/**
 * Native Windows WinMM MIDI adapter for Tauri v2 desktop builds (powered by Rust `midir`).
 * Completely bypasses WebView2 `http://tauri.localhost` Web MIDI / SysEx permission blocks
 * and supports full SysEx (Launchpad Mini [MK3] RGB/Text) + automatic hot-plug detection.
 */
export class TauriMidiAdapter implements MidiAdapter {
  readonly id = 'tauri-native-midi';
  readonly name = 'Windows Native MIDI (WinMM)';
  readonly isVirtual = false;

  private initialized = false;
  private devices: MidiDeviceInfo[] = [];
  private messageListeners = new Set<(msg: RawMidiMessage) => void>();
  private deviceListeners = new Set<(devices: MidiDeviceInfo[]) => void>();
  private unlistenFn: (() => void) | null = null;
  private pollTimer: number | null = null;

  isSupported(): boolean {
    return getTauriBridges() !== null;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  async init(): Promise<void> {
    const bridges = getTauriBridges();
    if (!bridges) {
      this.initialized = true;
      this.emitDevices();
      return;
    }

    if (!this.unlistenFn) {
      try {
        this.unlistenFn = await bridges.event.listen<NativeMidiPayloadDto>(
          'bbs-midi-message',
          (ev) => {
            const p = ev.payload;
            if (!p || !Array.isArray(p.data) || p.data.length === 0) return;
            const msg: RawMidiMessage = {
              adapterId: this.id,
              deviceId: p.deviceId,
              deviceName: p.deviceName,
              timestamp: performance.now(),
              data: new Uint8Array(p.data),
            };
            for (const listener of this.messageListeners) {
              listener(msg);
            }
          }
        );
      } catch {
        // ignore listener failure
      }
    }

    await this.scanAndConnect(bridges.core);

    if (this.pollTimer === null && typeof window !== 'undefined') {
      this.pollTimer = window.setInterval(() => {
        void this.scanAndConnect(bridges.core);
      }, 2500);
    }

    this.initialized = true;
  }

  private async scanAndConnect(core: TauriCoreBridge): Promise<void> {
    try {
      const list = await core.invoke<NativeMidiDeviceDto[]>('midi_connect_all');
      const next: MidiDeviceInfo[] = (list ?? []).map((d) => ({
        id: d.id,
        name: d.name,
        manufacturer: 'Windows MIDI',
        direction: d.direction,
        state: 'connected',
        adapterId: this.id,
        profileId: resolveMidiProfile(d.name, d.direction, false).id,
        isVirtual: false,
      }));

      const prevSig = this.devices.map((d) => `${d.id}:${d.direction}`).join('|');
      const nextSig = next.map((d) => `${d.id}:${d.direction}`).join('|');
      this.devices = next;
      if (prevSig !== nextSig || !this.initialized) {
        this.emitDevices();
      }
    } catch {
      // ignore transient scan error
    }
  }

  async dispose(): Promise<void> {
    if (this.pollTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.unlistenFn) {
      this.unlistenFn();
      this.unlistenFn = null;
    }
    this.devices = [];
    this.initialized = false;
  }

  getInputs(): MidiDeviceInfo[] {
    return this.devices.filter((d) => d.direction === 'input');
  }

  getOutputs(): MidiDeviceInfo[] {
    return this.devices.filter((d) => d.direction === 'output');
  }

  send(outputDeviceId: string, bytes: readonly number[] | Uint8Array): boolean {
    const bridges = getTauriBridges();
    if (!bridges) return false;
    const payload = bytes instanceof Uint8Array ? Array.from(bytes) : [...bytes];
    void bridges.core.invoke<boolean>('midi_send', {
      outputId: outputDeviceId,
      bytes: payload,
    });
    return true;
  }

  onMessage(listener: (msg: RawMidiMessage) => void): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  onDevicesChange(listener: (devices: MidiDeviceInfo[]) => void): () => void {
    this.deviceListeners.add(listener);
    return () => {
      this.deviceListeners.delete(listener);
    };
  }

  private emitDevices(): void {
    const snapshot = [...this.devices];
    for (const listener of this.deviceListeners) {
      listener(snapshot);
    }
  }
}
