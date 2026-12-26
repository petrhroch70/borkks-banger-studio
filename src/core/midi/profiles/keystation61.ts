import type {
  MidiDeviceDirection,
  MidiHardwareProfile,
  MidiNormalizedEvent,
  MidiTransportCommand,
  RawMidiMessage,
} from '../types';

/**
 * M-Audio Keystation 61 MK3
 * - 61 keys: C2 (36) to C7 (96)
 * - Pitch Bend, Mod Wheel (CC1), Volume Fader (CC7), Sustain Pedal (CC64)
 * - Virtual Port 2 ("MIDIIN2" / "Port 2" / "DAW"): Mackie Control transport & directional arrows
 */
const MACKIE_NOTE_TO_TRANSPORT: Readonly<Record<number, MidiTransportCommand>> = {
  86: 'loop',
  91: 'rewind',
  92: 'forward',
  93: 'stop',
  94: 'play',
  95: 'record',
  96: 'nav-up',
  97: 'nav-down',
  98: 'nav-left',
  99: 'nav-right',
  100: 'nav-enter',
};

function isKeystationPort2Name(deviceName: string): boolean {
  const lower = deviceName.toLowerCase();
  if (!lower.includes('keystation')) return false;
  return (
    lower.includes('port 2') ||
    lower.includes('midiin2') ||
    lower.includes('midiout2') ||
    lower.includes('daw') ||
    /\b2\b/.test(lower)
  );
}

function isKeystationMainName(deviceName: string): boolean {
  const lower = deviceName.toLowerCase();
  return lower.includes('keystation') && !isKeystationPort2Name(deviceName);
}

export function parseStandardMidiMessage(
  msg: RawMidiMessage,
  profileId: 'keystation61' | 'smk25mini' | 'generic' | 'virtual'
): MidiNormalizedEvent[] {
  const status = msg.data[0] ?? 0;
  if (status === 0xf0) {
    return [
      {
        type: 'sysex',
        deviceId: msg.deviceId,
        deviceName: msg.deviceName,
        profileId,
        data: msg.data,
        timestamp: msg.timestamp,
      },
    ];
  }

  const command = status & 0xf0;
  const channel = status & 0x0f;
  const data1 = msg.data[1] ?? 0;
  const data2 = msg.data[2] ?? 0;

  switch (command) {
    case 0x90:
      if (data2 === 0) {
        return [
          {
            type: 'noteOff',
            deviceId: msg.deviceId,
            deviceName: msg.deviceName,
            profileId,
            channel,
            note: data1,
            timestamp: msg.timestamp,
          },
        ];
      }
      return [
        {
          type: 'noteOn',
          deviceId: msg.deviceId,
          deviceName: msg.deviceName,
          profileId,
          channel,
          note: data1,
          velocity: data2 / 127,
          rawVelocity: data2,
          timestamp: msg.timestamp,
        },
      ];
    case 0x80:
      return [
        {
          type: 'noteOff',
          deviceId: msg.deviceId,
          deviceName: msg.deviceName,
          profileId,
          channel,
          note: data1,
          timestamp: msg.timestamp,
        },
      ];
    case 0xb0: {
      const semantic =
        data1 === 1
          ? 'modWheel'
          : data1 === 7
            ? 'volume'
            : data1 === 64
              ? 'sustain'
              : undefined;
      return [
        {
          type: 'cc',
          deviceId: msg.deviceId,
          deviceName: msg.deviceName,
          profileId,
          channel,
          controller: data1,
          value: data2 / 127,
          rawValue: data2,
          semantic,
          timestamp: msg.timestamp,
        },
      ];
    }
    case 0xc0:
      return [
        {
          type: 'programChange',
          deviceId: msg.deviceId,
          deviceName: msg.deviceName,
          profileId,
          channel,
          program: data1,
          timestamp: msg.timestamp,
        },
      ];
    case 0xe0: {
      const rawValue = (data2 << 7) | data1;
      const normalized = Math.max(-1, Math.min(1, (rawValue - 8192) / 8192));
      return [
        {
          type: 'pitchBend',
          deviceId: msg.deviceId,
          deviceName: msg.deviceName,
          profileId,
          channel,
          value: normalized,
          rawValue,
          timestamp: msg.timestamp,
        },
      ];
    }
    default:
      return [];
  }
}

export const keystation61Profile: MidiHardwareProfile = {
  id: 'keystation61',
  displayName: 'M-Audio Keystation 61 MK3',
  keyRange: { min: 36, max: 96 }, // C2..C7
  matchesDevice(deviceName: string, _direction: MidiDeviceDirection): boolean {
    return isKeystationMainName(deviceName);
  },
  parseMessage(msg: RawMidiMessage): MidiNormalizedEvent[] {
    return parseStandardMidiMessage(msg, 'keystation61');
  },
};

export const keystation61Port2Profile: MidiHardwareProfile = {
  id: 'keystation61-port2',
  displayName: 'M-Audio Keystation 61 MK3 (Port 2 — Mackie Control)',
  matchesDevice(deviceName: string, _direction: MidiDeviceDirection): boolean {
    return isKeystationPort2Name(deviceName);
  },
  parseMessage(msg: RawMidiMessage): MidiNormalizedEvent[] {
    const status = msg.data[0] ?? 0;
    const command = status & 0xf0;
    const data1 = msg.data[1] ?? 0;
    const data2 = msg.data[2] ?? 0;

    // Mackie Control sends Note On (velocity 127 = press, 0 = release) or Note Off for transport & arrows
    if (command === 0x90 || command === 0x80) {
      const transportCmd = MACKIE_NOTE_TO_TRANSPORT[data1];
      if (transportCmd) {
        const pressed = command === 0x90 && data2 > 0;
        return [
          {
            type: 'transport',
            deviceId: msg.deviceId,
            deviceName: msg.deviceName,
            profileId: 'keystation61-port2',
            command: transportCmd,
            pressed,
            timestamp: msg.timestamp,
          },
        ];
      }
    }

    // Some firmware revisions map transport to CC 115..119 in MIDI mode
    if (command === 0xb0) {
      const ccTransportMap: Readonly<Record<number, MidiTransportCommand>> = {
        115: 'rewind',
        116: 'forward',
        117: 'stop',
        118: 'play',
        119: 'record',
      };
      const transportCmd = ccTransportMap[data1];
      if (transportCmd) {
        return [
          {
            type: 'transport',
            deviceId: msg.deviceId,
            deviceName: msg.deviceName,
            profileId: 'keystation61-port2',
            command: transportCmd,
            pressed: data2 >= 64,
            timestamp: msg.timestamp,
          },
        ];
      }
    }

    return parseStandardMidiMessage(msg, 'keystation61');
  },
};
