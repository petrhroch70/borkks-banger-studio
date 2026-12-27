import {
  applyVelocityCurve,
  clampTranspose,
  type VelocityCurveMode,
} from '../config/appSettings';
import {
  buildLaunchpadCelebrationFrameSysEx,
  buildLaunchpadFaderSetupSysEx,
  buildLaunchpadLayoutSysEx,
  buildLaunchpadNoteOnLed,
  buildLaunchpadRgbSysEx,
  buildLaunchpadTextScrollSysEx,
  getMidiProfileById,
  resolveMidiProfile,
  type LaunchpadFaderSpec,
  type LaunchpadLedBehavior,
  type LaunchpadRgbColor,
} from './profiles';
import type {
  MidiAdapter,
  MidiDeviceInfo,
  MidiLearnMapping,
  MidiLogEntry,
  MidiNormalizedEvent,
  RawMidiMessage,
} from './types';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export function midiNoteToName(note: number): string {
  const octave = Math.floor(note / 12) - 1;
  const pitch = NOTE_NAMES[((note % 12) + 12) % 12] ?? 'C';
  return `${pitch}${octave}`;
}

function bytesToHex(data: Uint8Array): string {
  return Array.from(data)
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
}

function summarizeEvent(event: MidiNormalizedEvent): string {
  switch (event.type) {
    case 'noteOn':
      return `Note On ${midiNoteToName(event.note)} (${event.note}) vel=${event.rawVelocity}`;
    case 'noteOff':
      return `Note Off ${midiNoteToName(event.note)} (${event.note})`;
    case 'cc':
      return `CC${event.controller}${event.semantic ? ` [${event.semantic}]` : ''} = ${event.rawValue}`;
    case 'pitchBend':
      return `Pitch Bend ${event.value >= 0 ? '+' : ''}${event.value.toFixed(2)}`;
    case 'programChange':
      return `Program Change #${event.program}`;
    case 'transport':
      return `Transport ${event.command.toUpperCase()} (${event.pressed ? 'DOWN' : 'UP'})`;
    case 'pad':
      return `Pad [R${event.row + 1},C${event.col + 1}] #${event.note} ${event.pressed ? 'ON' : 'OFF'}`;
    case 'sysex':
      return `SysEx (${event.data.length} B)`;
  }
}

export interface MidiLearnAppliedEvent {
  mapping: MidiLearnMapping;
  value: number; // 0..1
  delta?: number;
}

/**
 * Central Multi-MIDI Router:
 * - Aggregates multiple MidiAdapter instances (Web MIDI + Virtual MIDI)
 * - Runs hardware-specific profiles (Keystation 61 MK3 + Port 2, SMK-25 MINI, Launchpad Mini MK3 SysEx)
 * - Routes Note On/Off, Velocity, Pitch Bend, CC, Transport, Pads
 * - Provides MIDI Learn mapping (any CC -> target parameter)
 * - Maintains a rolling live MIDI Monitor log
 */
export class MultiMidiRouter {
  private adapters = new Map<string, MidiAdapter>();
  private unsubscribers = new Map<string, Array<() => void>>();
  private knownConnectedDevices = new Map<string, MidiDeviceInfo>();
  private eventListeners = new Set<(event: MidiNormalizedEvent) => void>();
  private deviceListeners = new Set<(devices: MidiDeviceInfo[]) => void>();
  private logListeners = new Set<(entries: MidiLogEntry[]) => void>();
  private learnListeners = new Set<(applied: MidiLearnAppliedEvent) => void>();
  private learnStateListeners = new Set<
    (state: { learningTargetId: string | null; mappings: MidiLearnMapping[] }) => void
  >();

  private logBuffer: MidiLogEntry[] = [];
  private readonly maxLogEntries = 60;
  private logCounter = 0;

  private learningTarget: { targetId: string; label: string } | null = null;
  private learnMappings = new Map<string, MidiLearnMapping>();
  private welcomeBannerText = "BORKK'S BANGER STUDIO";
  private disabledDeviceIds = new Set<string>();
  private velocityCurve: VelocityCurveMode = 'linear';
  private globalTranspose = 0;
  private activeTransposedNotes = new Map<string, number>();

  setWelcomeBannerText(text: string): void {
    this.welcomeBannerText = text;
  }

  setDeviceEnabled(deviceId: string, enabled: boolean): void {
    if (enabled) {
      this.disabledDeviceIds.delete(deviceId);
    } else {
      this.disabledDeviceIds.add(deviceId);
    }
    this.refreshDevices();
  }

  setDisabledDeviceIds(ids: readonly string[]): void {
    this.disabledDeviceIds = new Set(ids);
  }

  getDisabledDeviceIds(): string[] {
    return Array.from(this.disabledDeviceIds);
  }

  isDeviceEnabled(deviceId: string): boolean {
    return !this.disabledDeviceIds.has(deviceId);
  }

  setVelocityCurve(curve: VelocityCurveMode): void {
    this.velocityCurve = curve;
  }

  getVelocityCurve(): VelocityCurveMode {
    return this.velocityCurve;
  }

  setGlobalTranspose(semitones: number): void {
    this.globalTranspose = clampTranspose(semitones);
  }

  getGlobalTranspose(): number {
    return this.globalTranspose;
  }

  async rescanAdapters(): Promise<MidiDeviceInfo[]> {
    for (const adapter of this.adapters.values()) {
      if (!adapter.isVirtual) {
        try {
          await adapter.init();
        } catch {
          // ignore re-init errors on unsupported browsers
        }
      }
    }
    this.refreshDevices();
    return this.getDevices();
  }

  /** Gracefully return any connected Launchpad Mini [MK3] to Live Mode (SysEx 0E 00). */
  resetLaunchpadLiveMode(): boolean {
    const outputs = this.getOutputs().filter(
      (o) => o.profileId === 'launchpad-mini-mk3' && !o.isVirtual
    );
    if (outputs.length === 0) return false;
    for (const out of outputs) {
      const profile = getMidiProfileById(out.profileId);
      profile.onDisconnecting?.(out, (outId, bytes) => this.send(outId, bytes), outputs);
    }
    return true;
  }

  /** Clear all saved MIDI Learn CC mappings at once. */
  clearAllMidiLearnMappings(): void {
    this.learnMappings.clear();
    this.learningTarget = null;
    this.emitLearnState();
  }

  async registerAdapter(adapter: MidiAdapter): Promise<void> {
    if (this.adapters.has(adapter.id)) return;
    this.adapters.set(adapter.id, adapter);

    const unsubMsg = adapter.onMessage((msg) => this.handleRawMessage(adapter, msg));
    const unsubDev = adapter.onDevicesChange(() => this.refreshDevices());
    this.unsubscribers.set(adapter.id, [unsubMsg, unsubDev]);

    if (!adapter.isInitialized()) {
      await adapter.init();
    }
    this.refreshDevices();
  }

  async dispose(): Promise<void> {
    // Gracefully return Launchpad Mini [MK3] to Live Mode before closing
    const outputs = this.getOutputs();
    for (const device of this.knownConnectedDevices.values()) {
      if (device.isVirtual) continue;
      const profile = getMidiProfileById(device.profileId);
      profile.onDisconnecting?.(device, (outId, bytes) => this.send(outId, bytes), outputs);
    }

    for (const unsubs of this.unsubscribers.values()) {
      for (const fn of unsubs) fn();
    }
    this.unsubscribers.clear();

    for (const adapter of this.adapters.values()) {
      await adapter.dispose();
    }
    this.adapters.clear();
    this.knownConnectedDevices.clear();
  }

  getDevices(): MidiDeviceInfo[] {
    const all: MidiDeviceInfo[] = [];
    for (const adapter of this.adapters.values()) {
      all.push(...adapter.getInputs(), ...adapter.getOutputs());
    }
    return all;
  }

  getInputs(): MidiDeviceInfo[] {
    const inputs: MidiDeviceInfo[] = [];
    for (const adapter of this.adapters.values()) {
      inputs.push(...adapter.getInputs());
    }
    return inputs;
  }

  getOutputs(): MidiDeviceInfo[] {
    const outputs: MidiDeviceInfo[] = [];
    for (const adapter of this.adapters.values()) {
      outputs.push(...adapter.getOutputs());
    }
    return outputs;
  }

  getLog(): MidiLogEntry[] {
    return this.logBuffer;
  }

  clearLog(): void {
    this.logBuffer = [];
    this.emitLog();
  }

  send(outputDeviceId: string, bytes: readonly number[] | Uint8Array): boolean {
    if (this.disabledDeviceIds.has(outputDeviceId)) return false;
    for (const adapter of this.adapters.values()) {
      const hasOutput = adapter.getOutputs().some((o) => o.id === outputDeviceId);
      if (hasOutput) {
        return adapter.send(outputDeviceId, bytes);
      }
    }
    return false;
  }

  /** Convenience helper to push RGB pad LEDs to any connected Launchpad Mini [MK3]. */
  setLaunchpadPadRgb(note: number, color: LaunchpadRgbColor): boolean {
    const outputs = this.getOutputs().filter(
      (o) => o.profileId === 'launchpad-mini-mk3' && !o.isVirtual
    );
    if (outputs.length === 0) return false;
    const payload = buildLaunchpadRgbSysEx([{ note, color }]);
    return outputs.every((out) => this.send(out.id, payload));
  }

  /** Convenience helper to set pad palette LED via Note On (Ch1 static / Ch2 flash / Ch3 pulse). */
  setLaunchpadPadPalette(
    note: number,
    paletteColor: number,
    behavior: LaunchpadLedBehavior = 'static'
  ): boolean {
    const outputs = this.getOutputs().filter(
      (o) => o.profileId === 'launchpad-mini-mk3' && !o.isVirtual
    );
    if (outputs.length === 0) return false;
    const payload = buildLaunchpadNoteOnLed(note, paletteColor, behavior);
    return outputs.every((out) => this.send(out.id, payload));
  }

  /** Scroll custom text across any connected Launchpad Mini [MK3] via SysEx 0x07. */
  scrollLaunchpadText(text: string, color?: LaunchpadRgbColor): boolean {
    const outputs = this.getOutputs().filter(
      (o) => o.profileId === 'launchpad-mini-mk3' && !o.isVirtual
    );
    if (outputs.length === 0) return false;
    const payload = buildLaunchpadTextScrollSysEx(text, { loop: false, speed: 12, color });
    return outputs.every((out) => this.send(out.id, payload));
  }

  /** Configure vertical RGB faders via SysEx 0x01 for Frankensound hardware control. */
  enableLaunchpadFrankenFaders(faders: readonly LaunchpadFaderSpec[]): boolean {
    const outputs = this.getOutputs().filter(
      (o) => o.profileId === 'launchpad-mini-mk3' && !o.isVirtual
    );
    if (outputs.length === 0) return false;
    const setupMsg = buildLaunchpadFaderSetupSysEx(faders, 'vertical');
    const layoutMsg = buildLaunchpadLayoutSysEx('faders');
    return outputs.every((out) => this.send(out.id, setupMsg) && this.send(out.id, layoutMsg));
  }

  /** Restore Programmer Mode layout on connected Launchpad Mini [MK3]. */
  restoreLaunchpadProgrammerLayout(): boolean {
    const outputs = this.getOutputs().filter(
      (o) => o.profileId === 'launchpad-mini-mk3' && !o.isVirtual
    );
    if (outputs.length === 0) return false;
    const layoutMsg = buildLaunchpadLayoutSysEx('programmer');
    return outputs.every((out) => this.send(out.id, layoutMsg));
  }

  /** Play an RGB celebration wave (0x03) + scrolling banner text (0x07) on Launchpad Mini [MK3]. */
  triggerLaunchpadCelebration(
    bannerText: string,
    color: LaunchpadRgbColor = { r: 0, g: 120, b: 127 }
  ): boolean {
    const outputs = this.getOutputs().filter(
      (o) => o.profileId === 'launchpad-mini-mk3' && !o.isVirtual
    );
    if (outputs.length === 0) return false;

    for (let step = 0; step < 15; step += 1) {
      setTimeout(() => {
        const frame = buildLaunchpadCelebrationFrameSysEx(step, color);
        for (const out of outputs) {
          this.send(out.id, frame);
        }
      }, step * 45);
    }

    setTimeout(() => {
      this.scrollLaunchpadText(bannerText, color);
    }, 15 * 45 + 60);

    return true;
  }

  // --- MIDI Learn API ---

  startMidiLearn(targetId: string, label: string): void {
    this.learningTarget = { targetId, label };
    this.emitLearnState();
  }

  cancelMidiLearn(): void {
    this.learningTarget = null;
    this.emitLearnState();
  }

  clearMidiLearnMapping(targetId: string): void {
    this.learnMappings.delete(targetId);
    this.emitLearnState();
  }

  getMidiLearnMappings(): MidiLearnMapping[] {
    return Array.from(this.learnMappings.values());
  }

  getLearningTargetId(): string | null {
    return this.learningTarget?.targetId ?? null;
  }

  // --- Subscriptions ---

  onEvent(listener: (event: MidiNormalizedEvent) => void): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  onDevicesChange(listener: (devices: MidiDeviceInfo[]) => void): () => void {
    this.deviceListeners.add(listener);
    return () => {
      this.deviceListeners.delete(listener);
    };
  }

  onLogChange(listener: (entries: MidiLogEntry[]) => void): () => void {
    this.logListeners.add(listener);
    return () => {
      this.logListeners.delete(listener);
    };
  }

  onLearnApplied(listener: (applied: MidiLearnAppliedEvent) => void): () => void {
    this.learnListeners.add(listener);
    return () => {
      this.learnListeners.delete(listener);
    };
  }

  onLearnStateChange(
    listener: (state: { learningTargetId: string | null; mappings: MidiLearnMapping[] }) => void
  ): () => void {
    this.learnStateListeners.add(listener);
    return () => {
      this.learnStateListeners.delete(listener);
    };
  }

  private refreshDevices(): void {
    const current = this.getDevices();
    const outputs = this.getOutputs();
    const currentIds = new Set(current.map((d) => `${d.adapterId}:${d.direction}:${d.id}`));

    // Detect newly connected devices and run hardware profile handshake (e.g. Launchpad Programmer Mode + Welcome Scroll)
    const initializedProfiles = new Set<string>();
    for (const dev of current) {
      const key = `${dev.adapterId}:${dev.direction}:${dev.id}`;
      if (!this.knownConnectedDevices.has(key)) {
        this.knownConnectedDevices.set(key, dev);
        if (!dev.isVirtual && dev.direction === 'output' && !initializedProfiles.has(dev.profileId)) {
          const profile = getMidiProfileById(dev.profileId);
          profile.onConnected?.(
            dev,
            (outId, bytes) => this.send(outId, bytes),
            outputs,
            this.welcomeBannerText
          );
          initializedProfiles.add(dev.profileId);
        }
      }
    }

    // Detect disconnected devices
    for (const [key, prev] of this.knownConnectedDevices.entries()) {
      if (!currentIds.has(key)) {
        this.knownConnectedDevices.delete(key);
        if (!prev.isVirtual && prev.direction === 'output') {
          const profile = getMidiProfileById(prev.profileId);
          profile.onDisconnecting?.(prev, (outId, bytes) => this.send(outId, bytes), outputs);
        }
      }
    }

    for (const listener of this.deviceListeners) {
      listener(current);
    }
  }

  private handleRawMessage(adapter: MidiAdapter, msg: RawMidiMessage): void {
    if (this.disabledDeviceIds.has(msg.deviceId)) {
      return;
    }
    const profile = resolveMidiProfile(msg.deviceName, 'input', adapter.isVirtual);
    const events = profile.parseMessage(msg);
    const rawHex = bytesToHex(msg.data);

    if (events.length === 0) {
      this.appendLog({
        id: `m-${++this.logCounter}`,
        timestamp: Date.now(),
        deviceId: msg.deviceId,
        deviceName: msg.deviceName,
        profileId: profile.id,
        summary: `Raw [${rawHex}]`,
        rawHex,
        eventType: 'raw',
      });
      return;
    }

    for (const rawEvent of events) {
      let event: MidiNormalizedEvent = rawEvent;
      if (rawEvent.type === 'noteOn') {
        const transposedNote = Math.max(0, Math.min(127, rawEvent.note + this.globalTranspose));
        const curvedVel = applyVelocityCurve(rawEvent.velocity, this.velocityCurve);
        this.activeTransposedNotes.set(`${rawEvent.deviceId}:${rawEvent.note}`, transposedNote);
        event = {
          ...rawEvent,
          note: transposedNote,
          velocity: curvedVel,
          rawVelocity: Math.max(1, Math.min(127, Math.round(curvedVel * 127))),
        };
      } else if (rawEvent.type === 'noteOff') {
        const key = `${rawEvent.deviceId}:${rawEvent.note}`;
        const prev = this.activeTransposedNotes.get(key);
        this.activeTransposedNotes.delete(key);
        const transposedNote = prev ?? Math.max(0, Math.min(127, rawEvent.note + this.globalTranspose));
        event = {
          ...rawEvent,
          note: transposedNote,
        };
      }

      this.appendLog({
        id: `m-${++this.logCounter}`,
        timestamp: Date.now(),
        deviceId: msg.deviceId,
        deviceName: msg.deviceName,
        profileId: event.profileId,
        summary: summarizeEvent(event),
        rawHex,
        eventType: event.type,
      });

      // Handle MIDI Learn capture & routing on CC events
      if (event.type === 'cc') {
        if (this.learningTarget) {
          const mapping: MidiLearnMapping = {
            targetId: this.learningTarget.targetId,
            label: this.learningTarget.label,
            controller: event.controller,
            channel: event.channel,
            deviceId: null, // accept from any device for frictionless play
          };
          this.learnMappings.set(mapping.targetId, mapping);
          this.learningTarget = null;
          this.emitLearnState();
        }

        for (const mapping of this.learnMappings.values()) {
          const matchesChannel = mapping.channel === null || mapping.channel === event.channel;
          const matchesDevice = mapping.deviceId === null || mapping.deviceId === event.deviceId;
          if (mapping.controller === event.controller && matchesChannel && matchesDevice) {
            for (const listener of this.learnListeners) {
              listener({ mapping, value: event.value, delta: event.delta });
            }
          }
        }
      }

      for (const listener of this.eventListeners) {
        listener(event);
      }
    }
  }

  private appendLog(entry: MidiLogEntry): void {
    this.logBuffer = [entry, ...this.logBuffer].slice(0, this.maxLogEntries);
    this.emitLog();
  }

  private emitLog(): void {
    for (const listener of this.logListeners) {
      listener(this.logBuffer);
    }
  }

  private emitLearnState(): void {
    const state = {
      learningTargetId: this.learningTarget?.targetId ?? null,
      mappings: this.getMidiLearnMappings(),
    };
    for (const listener of this.learnStateListeners) {
      listener(state);
    }
  }
}
