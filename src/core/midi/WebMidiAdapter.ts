import { resolveMidiProfile } from './profiles';
import type { MidiAdapter, MidiDeviceInfo, RawMidiMessage } from './types';

/**
 * Web MIDI API adapter with SysEx enabled (`sysex: true`) and hot-plug multi-device detection.
 * Falls back cleanly when running in browsers without Web MIDI support.
 */
export class WebMidiAdapter implements MidiAdapter {
  readonly id = 'web-midi';
  readonly name = 'Web MIDI API';
  readonly isVirtual = false;

  private midiAccess: MIDIAccess | null = null;
  private initialized = false;
  private messageListeners = new Set<(msg: RawMidiMessage) => void>();
  private deviceListeners = new Set<(devices: MidiDeviceInfo[]) => void>();
  private boundInputs = new Map<string, MIDIInput>();

  isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  async init(): Promise<void> {
    if (this.initialized && this.midiAccess) {
      this.syncInputListeners();
      this.emitDevices();
      return;
    }
    if (!this.isSupported()) {
      this.initialized = true;
      this.emitDevices();
      return;
    }

    try {
      // Request SysEx access for Launchpad Mini [MK3] Programmer Mode / RGB / Text Scrolling
      this.midiAccess = await navigator.requestMIDIAccess({ sysex: true });
    } catch {
      // Fallback without SysEx if user/browser blocks SysEx permission
      try {
        this.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      } catch {
        this.midiAccess = null;
      }
    }

    if (this.midiAccess) {
      this.midiAccess.onstatechange = () => {
        this.syncInputListeners();
        this.emitDevices();
      };
      this.syncInputListeners();
    }

    this.initialized = true;
    this.emitDevices();
  }

  async dispose(): Promise<void> {
    for (const input of this.boundInputs.values()) {
      input.onmidimessage = null;
    }
    this.boundInputs.clear();
    if (this.midiAccess) {
      this.midiAccess.onstatechange = null;
      this.midiAccess = null;
    }
    this.initialized = false;
  }

  getInputs(): MidiDeviceInfo[] {
    if (!this.midiAccess) return [];
    const list: MidiDeviceInfo[] = [];
    this.midiAccess.inputs.forEach((input) => {
      if (input.state !== 'connected') return;
      const name = input.name ?? 'Unknown MIDI Input';
      list.push({
        id: input.id,
        name,
        manufacturer: input.manufacturer ?? '',
        direction: 'input',
        state: input.state,
        adapterId: this.id,
        profileId: resolveMidiProfile(name, 'input', false).id,
        isVirtual: false,
      });
    });
    return list;
  }

  getOutputs(): MidiDeviceInfo[] {
    if (!this.midiAccess) return [];
    const list: MidiDeviceInfo[] = [];
    this.midiAccess.outputs.forEach((output) => {
      if (output.state !== 'connected') return;
      const name = output.name ?? 'Unknown MIDI Output';
      list.push({
        id: output.id,
        name,
        manufacturer: output.manufacturer ?? '',
        direction: 'output',
        state: output.state,
        adapterId: this.id,
        profileId: resolveMidiProfile(name, 'output', false).id,
        isVirtual: false,
      });
    });
    return list;
  }

  send(outputDeviceId: string, bytes: readonly number[] | Uint8Array): boolean {
    if (!this.midiAccess) return false;
    const output = this.midiAccess.outputs.get(outputDeviceId);
    if (!output || output.state !== 'connected') return false;
    try {
      const payload = bytes instanceof Uint8Array ? Array.from(bytes) : [...bytes];
      output.send(payload);
      return true;
    } catch {
      return false;
    }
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

  private syncInputListeners(): void {
    if (!this.midiAccess) return;

    const activeIds = new Set<string>();
    this.midiAccess.inputs.forEach((input) => {
      if (input.state !== 'connected') return;
      activeIds.add(input.id);
      if (!this.boundInputs.has(input.id)) {
        if (typeof input.open === 'function') {
          void input.open().catch(() => {
            // ignore open failure on already-open ports
          });
        }
        input.onmidimessage = (event: MIDIMessageEvent) => {
          const rawData = event.data;
          if (!rawData || rawData.length === 0) return;
          const msg: RawMidiMessage = {
            adapterId: this.id,
            deviceId: input.id,
            deviceName: input.name ?? 'Unknown MIDI Input',
            timestamp: event.timeStamp || performance.now(),
            data: new Uint8Array(rawData),
          };
          for (const listener of this.messageListeners) {
            listener(msg);
          }
        };
        this.boundInputs.set(input.id, input);
      }
    });

    for (const [id, input] of this.boundInputs.entries()) {
      if (!activeIds.has(id)) {
        input.onmidimessage = null;
        this.boundInputs.delete(id);
      }
    }
  }

  private emitDevices(): void {
    const all = [...this.getInputs(), ...this.getOutputs()];
    for (const listener of this.deviceListeners) {
      listener(all);
    }
  }
}
