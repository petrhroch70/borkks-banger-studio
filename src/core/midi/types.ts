export type MidiDeviceDirection = 'input' | 'output';

export type MidiProfileId =
  | 'keystation61'
  | 'keystation61-port2'
  | 'smk25mini'
  | 'launchpad-mini-mk3'
  | 'virtual'
  | 'generic';

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  direction: MidiDeviceDirection;
  state: 'connected' | 'disconnected';
  adapterId: string;
  profileId: MidiProfileId;
  isVirtual: boolean;
}

export interface RawMidiMessage {
  adapterId: string;
  deviceId: string;
  deviceName: string;
  timestamp: number;
  data: Uint8Array;
}

export type MidiTransportCommand =
  | 'play'
  | 'stop'
  | 'record'
  | 'loop'
  | 'rewind'
  | 'forward'
  | 'nav-up'
  | 'nav-down'
  | 'nav-left'
  | 'nav-right'
  | 'nav-enter';

export type MidiNormalizedEvent =
  | {
      type: 'noteOn';
      deviceId: string;
      deviceName: string;
      profileId: MidiProfileId;
      channel: number;
      note: number;
      velocity: number; // 0..1
      rawVelocity: number; // 0..127
      timestamp: number;
    }
  | {
      type: 'noteOff';
      deviceId: string;
      deviceName: string;
      profileId: MidiProfileId;
      channel: number;
      note: number;
      timestamp: number;
    }
  | {
      type: 'cc';
      deviceId: string;
      deviceName: string;
      profileId: MidiProfileId;
      channel: number;
      controller: number;
      value: number; // 0..1
      rawValue: number; // 0..127
      semantic?: 'modWheel' | 'volume' | 'sustain' | 'encoder';
      delta?: number; // relative step for 360° encoders
      timestamp: number;
    }
  | {
      type: 'pitchBend';
      deviceId: string;
      deviceName: string;
      profileId: MidiProfileId;
      channel: number;
      value: number; // -1..+1
      rawValue: number; // 0..16383
      timestamp: number;
    }
  | {
      type: 'programChange';
      deviceId: string;
      deviceName: string;
      profileId: MidiProfileId;
      channel: number;
      program: number; // 0..127
      timestamp: number;
    }
  | {
      type: 'transport';
      deviceId: string;
      deviceName: string;
      profileId: MidiProfileId;
      command: MidiTransportCommand;
      pressed: boolean;
      timestamp: number;
    }
  | {
      type: 'pad';
      deviceId: string;
      deviceName: string;
      profileId: MidiProfileId;
      row: number; // 0..7 (bottom to top)
      col: number; // 0..7 (left to right)
      note: number;
      velocity: number; // 0..1
      pressed: boolean;
      timestamp: number;
    }
  | {
      type: 'sysex';
      deviceId: string;
      deviceName: string;
      profileId: MidiProfileId;
      data: Uint8Array;
      timestamp: number;
    };

export interface MidiLogEntry {
  id: string;
  timestamp: number;
  deviceId: string;
  deviceName: string;
  profileId: MidiProfileId;
  summary: string;
  rawHex: string;
  eventType: MidiNormalizedEvent['type'] | 'raw';
}

export interface MidiLearnMapping {
  targetId: string;
  controller: number;
  channel: number | null; // null = omni
  deviceId: string | null; // null = any device
  label: string;
}

export interface MidiAdapter {
  readonly id: string;
  readonly name: string;
  readonly isVirtual: boolean;
  isSupported(): boolean;
  isInitialized(): boolean;
  init(): Promise<void>;
  dispose(): Promise<void>;
  getInputs(): MidiDeviceInfo[];
  getOutputs(): MidiDeviceInfo[];
  send(outputDeviceId: string, bytes: readonly number[] | Uint8Array): boolean;
  onMessage(listener: (msg: RawMidiMessage) => void): () => void;
  onDevicesChange(listener: (devices: MidiDeviceInfo[]) => void): () => void;
}

export interface MidiHardwareProfile {
  readonly id: MidiProfileId;
  readonly displayName: string;
  readonly keyRange?: { min: number; max: number };
  matchesDevice(deviceName: string, direction: MidiDeviceDirection): boolean;
  parseMessage(msg: RawMidiMessage): MidiNormalizedEvent[];
  onConnected?(
    device: MidiDeviceInfo,
    send: (outputDeviceId: string, bytes: readonly number[]) => boolean,
    allOutputs: MidiDeviceInfo[],
    welcomeText?: string
  ): void;
  onDisconnecting?(
    device: MidiDeviceInfo,
    send: (outputDeviceId: string, bytes: readonly number[]) => boolean,
    allOutputs: MidiDeviceInfo[]
  ): void;
}
