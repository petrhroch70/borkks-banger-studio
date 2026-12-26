import { padGridToLaunchpadNote } from './profiles/launchpadMiniMk3';
import type { MidiAdapter, MidiDeviceInfo, RawMidiMessage } from './types';

/**
 * PC keyboard layout mapped to chromatic MIDI offsets relative to baseOctave (default C3 = 48).
 * Lower row (Z..M) + upper row (Q..P) gives 2+ octaves of playable keys without hardware.
 */
const PC_KEY_TO_SEMITONE: Readonly<Record<string, number>> = {
  // Lower octave (C..B)
  KeyZ: 0,
  KeyS: 1,
  KeyX: 2,
  KeyD: 3,
  KeyC: 4,
  KeyV: 5,
  KeyG: 6,
  KeyB: 7,
  KeyH: 8,
  KeyN: 9,
  KeyJ: 10,
  KeyM: 11,
  Comma: 12,
  // Upper octave (C+1..F+2)
  KeyQ: 12,
  Digit2: 13,
  KeyW: 14,
  Digit3: 15,
  KeyE: 16,
  KeyR: 17,
  Digit5: 18,
  KeyT: 19,
  Digit6: 20,
  KeyY: 21,
  Digit7: 22,
  KeyU: 23,
  KeyI: 24,
  Digit9: 25,
  KeyO: 26,
  Digit0: 27,
  KeyP: 28,
};

export const VIRTUAL_KEYBOARD_DEVICE_ID = 'virtual-keyboard-in';
export const VIRTUAL_LAUNCHPAD_DEVICE_ID = 'virtual-launchpad-in';
export const VIRTUAL_OUTPUT_DEVICE_ID = 'virtual-launchpad-out';

/**
 * Full software-emulated MIDI adapter for development and zero-friction web usage without hardware.
 * Emulates 61-key MIDI keyboard (via PC keyboard or programmatic triggers), Pitch Bend, Mod Wheel,
 * Sustain, Volume Fader, and 8x8 Launchpad pads.
 */
export class VirtualMidiAdapter implements MidiAdapter {
  readonly id = 'virtual-midi';
  readonly name = 'Virtual MIDI Mode';
  readonly isVirtual = true;

  private initialized = false;
  private enabled = false;
  private baseOctave = 3; // C3 = 48
  private velocity = 104;
  private activeKeyboardNotes = new Map<string, number>();
  private messageListeners = new Set<(msg: RawMidiMessage) => void>();
  private deviceListeners = new Set<(devices: MidiDeviceInfo[]) => void>();
  private keyDownHandler: ((e: KeyboardEvent) => void) | null = null;
  private keyUpHandler: ((e: KeyboardEvent) => void) | null = null;
  private blurHandler: (() => void) | null = null;

  isSupported(): boolean {
    return true;
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getBaseOctave(): number {
    return this.baseOctave;
  }

  setBaseOctave(octave: number): void {
    this.releaseAllKeyboardNotes();
    this.baseOctave = Math.max(1, Math.min(6, Math.round(octave)));
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    this.emitDevices();
  }

  async dispose(): Promise<void> {
    this.setEnabled(false);
    this.initialized = false;
  }

  setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (enabled) {
      this.attachKeyboardListeners();
    } else {
      this.releaseAllKeyboardNotes();
      this.detachKeyboardListeners();
    }
    this.emitDevices();
  }

  getInputs(): MidiDeviceInfo[] {
    if (!this.enabled) return [];
    return [
      {
        id: VIRTUAL_KEYBOARD_DEVICE_ID,
        name: 'Virtual Keystation 61 (PC Keyboard)',
        manufacturer: 'BBS Virtual',
        direction: 'input',
        state: 'connected',
        adapterId: this.id,
        profileId: 'virtual',
        isVirtual: true,
      },
      {
        id: VIRTUAL_LAUNCHPAD_DEVICE_ID,
        name: 'Virtual Launchpad 8x8',
        manufacturer: 'BBS Virtual',
        direction: 'input',
        state: 'connected',
        adapterId: this.id,
        profileId: 'launchpad-mini-mk3',
        isVirtual: true,
      },
    ];
  }

  getOutputs(): MidiDeviceInfo[] {
    if (!this.enabled) return [];
    return [
      {
        id: VIRTUAL_OUTPUT_DEVICE_ID,
        name: 'Virtual Launchpad LED Out',
        manufacturer: 'BBS Virtual',
        direction: 'output',
        state: 'connected',
        adapterId: this.id,
        profileId: 'launchpad-mini-mk3',
        isVirtual: true,
      },
    ];
  }

  send(_outputDeviceId: string, _bytes: readonly number[] | Uint8Array): boolean {
    return this.enabled;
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

  /** Programmatic Note On (from UI keyboard click or test harness). */
  triggerNoteOn(note: number, velocity = this.velocity, channel = 0): void {
    const safeNote = Math.max(0, Math.min(127, Math.round(note)));
    const safeVel = Math.max(1, Math.min(127, Math.round(velocity)));
    this.emitRaw(VIRTUAL_KEYBOARD_DEVICE_ID, 'Virtual Keystation 61 (PC Keyboard)', [
      0x90 | (channel & 0x0f),
      safeNote,
      safeVel,
    ]);
  }

  triggerNoteOff(note: number, channel = 0): void {
    const safeNote = Math.max(0, Math.min(127, Math.round(note)));
    this.emitRaw(VIRTUAL_KEYBOARD_DEVICE_ID, 'Virtual Keystation 61 (PC Keyboard)', [
      0x80 | (channel & 0x0f),
      safeNote,
      0,
    ]);
  }

  /** Simulate Pitch Bend (-1..+1). */
  triggerPitchBend(normalized: number, channel = 0): void {
    const clamped = Math.max(-1, Math.min(1, normalized));
    const value14 = Math.max(0, Math.min(16383, Math.round((clamped + 1) * 8191.5)));
    const lsb = value14 & 0x7f;
    const msb = (value14 >> 7) & 0x7f;
    this.emitRaw(VIRTUAL_KEYBOARD_DEVICE_ID, 'Virtual Keystation 61 (PC Keyboard)', [
      0xe0 | (channel & 0x0f),
      lsb,
      msb,
    ]);
  }

  /** Simulate Control Change (Mod Wheel CC1, Volume CC7, Sustain CC64, custom CC for MIDI Learn). */
  triggerCC(controller: number, value01: number, channel = 0): void {
    const raw = Math.max(0, Math.min(127, Math.round(value01 * 127)));
    this.emitRaw(VIRTUAL_KEYBOARD_DEVICE_ID, 'Virtual Keystation 61 (PC Keyboard)', [
      0xb0 | (channel & 0x0f),
      controller & 0x7f,
      raw,
    ]);
  }

  /** Simulate an 8x8 Launchpad pad press/release (row 0..7, col 0..7). */
  triggerPad(row: number, col: number, pressed: boolean, velocity = 110): void {
    const note = padGridToLaunchpadNote(row, col);
    this.emitRaw(VIRTUAL_LAUNCHPAD_DEVICE_ID, 'Virtual Launchpad 8x8', [
      pressed ? 0x90 : 0x80,
      note,
      pressed ? Math.max(1, Math.min(127, velocity)) : 0,
    ]);
  }

  private emitRaw(deviceId: string, deviceName: string, bytes: number[]): void {
    const msg: RawMidiMessage = {
      adapterId: this.id,
      deviceId,
      deviceName,
      timestamp: performance.now(),
      data: new Uint8Array(bytes),
    };
    for (const listener of this.messageListeners) {
      listener(msg);
    }
  }

  private emitDevices(): void {
    const all = [...this.getInputs(), ...this.getOutputs()];
    for (const listener of this.deviceListeners) {
      listener(all);
    }
  }

  private attachKeyboardListeners(): void {
    if (typeof window === 'undefined' || this.keyDownHandler) return;

    this.keyDownHandler = (event: KeyboardEvent) => {
      if (!this.enabled || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.code === 'Minus' || event.code === 'BracketLeft') {
        this.setBaseOctave(this.baseOctave - 1);
        return;
      }
      if (event.code === 'Equal' || event.code === 'BracketRight') {
        this.setBaseOctave(this.baseOctave + 1);
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        this.triggerCC(64, 1); // Sustain down
        return;
      }

      const semitone = PC_KEY_TO_SEMITONE[event.code];
      if (semitone === undefined) return;

      const midiNote = (this.baseOctave + 1) * 12 + semitone;
      if (midiNote < 0 || midiNote > 127) return;
      if (this.activeKeyboardNotes.has(event.code)) return;

      this.activeKeyboardNotes.set(event.code, midiNote);
      this.triggerNoteOn(midiNote, this.velocity);
    };

    this.keyUpHandler = (event: KeyboardEvent) => {
      if (!this.enabled) return;
      if (event.code === 'Space') {
        this.triggerCC(64, 0); // Sustain up
        return;
      }

      const activeNote = this.activeKeyboardNotes.get(event.code);
      if (activeNote === undefined) return;

      this.activeKeyboardNotes.delete(event.code);
      this.triggerNoteOff(activeNote);
    };

    this.blurHandler = () => {
      this.releaseAllKeyboardNotes();
    };

    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    window.addEventListener('blur', this.blurHandler);
  }

  private detachKeyboardListeners(): void {
    if (typeof window === 'undefined') return;
    if (this.keyDownHandler) {
      window.removeEventListener('keydown', this.keyDownHandler);
      this.keyDownHandler = null;
    }
    if (this.keyUpHandler) {
      window.removeEventListener('keyup', this.keyUpHandler);
      this.keyUpHandler = null;
    }
    if (this.blurHandler) {
      window.removeEventListener('blur', this.blurHandler);
      this.blurHandler = null;
    }
  }

  private releaseAllKeyboardNotes(): void {
    for (const note of this.activeKeyboardNotes.values()) {
      this.triggerNoteOff(note);
    }
    this.activeKeyboardNotes.clear();
  }
}
