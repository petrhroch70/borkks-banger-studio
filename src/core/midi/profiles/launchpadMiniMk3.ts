import type {
  MidiDeviceDirection,
  MidiDeviceInfo,
  MidiHardwareProfile,
  MidiNormalizedEvent,
  RawMidiMessage,
} from '../types';

/**
 * Novation Launchpad Mini [MK3]
 * Exact SysEx Header: [0xF0, 0x00, 0x20, 0x29, 0x02, 0x0D, ... , 0xF7]
 * - Programmer Mode: 0x0E, 0x01 (Live Mode restore on disconnect: 0x0E, 0x00)
 * - RGB Pad LEDs via SysEx 0x03 or Note On (Ch1=static, Ch2=flashing, Ch3=pulsing)
 * - Text Scrolling via SysEx 0x07
 */
export const LAUNCHPAD_MINI_MK3_SYSEX_HEADER = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x0d] as const;

export type LaunchpadLedBehavior = 'static' | 'flashing' | 'pulsing';

export interface LaunchpadRgbColor {
  r: number; // 0..127
  g: number; // 0..127
  b: number; // 0..127
}

export function buildLaunchpadSysEx(payload: readonly number[]): number[] {
  return [...LAUNCHPAD_MINI_MK3_SYSEX_HEADER, ...payload, 0xf7];
}

/** Switch Launchpad Mini [MK3] between Live Mode (0x00) and Programmer Mode (0x01). */
export function buildLaunchpadProgrammerModeSysEx(enabled: boolean): number[] {
  return buildLaunchpadSysEx([0x0e, enabled ? 0x01 : 0x00]);
}

/**
 * Set one or more pads using SysEx 0x03 RGB lighting specification.
 * Spec entry: [0x03 (RGB type), ledIndex, r(0..127), g(0..127), b(0..127)]
 */
export function buildLaunchpadRgbSysEx(
  entries: ReadonlyArray<{ note: number; color: LaunchpadRgbColor }>
): number[] {
  const payload: number[] = [0x03];
  for (const entry of entries) {
    const r = Math.max(0, Math.min(127, Math.round(entry.color.r)));
    const g = Math.max(0, Math.min(127, Math.round(entry.color.g)));
    const b = Math.max(0, Math.min(127, Math.round(entry.color.b)));
    payload.push(0x03, entry.note & 0x7f, r, g, b);
  }
  return buildLaunchpadSysEx(payload);
}

/**
 * Set a single pad color via standard Note On (Programmer Mode):
 * - Channel 1 (0x90): static palette color
 * - Channel 2 (0x91): flashing palette color
 * - Channel 3 (0x92): pulsing palette color
 */
export function buildLaunchpadNoteOnLed(
  note: number,
  paletteColor: number,
  behavior: LaunchpadLedBehavior = 'static'
): number[] {
  const statusByte = behavior === 'flashing' ? 0x91 : behavior === 'pulsing' ? 0x92 : 0x90;
  return [statusByte, note & 0x7f, Math.max(0, Math.min(127, Math.round(paletteColor)))];
}

/**
 * Scroll ASCII text across Launchpad Mini [MK3] via SysEx 0x07.
 * Format: [HEADER, 0x07, loop(0|1), speed(1..127), colourType(1=RGB), r, g, b, ...ascii, 0xF7]
 */
export function buildLaunchpadTextScrollSysEx(
  text: string,
  options?: {
    loop?: boolean;
    speed?: number;
    color?: LaunchpadRgbColor;
  }
): number[] {
  const loop = options?.loop ? 0x01 : 0x00;
  const speed = Math.max(1, Math.min(127, Math.round(options?.speed ?? 10)));
  const color = options?.color ?? { r: 0, g: 115, b: 127 }; // Neon Cyan
  const asciiBytes: number[] = [];
  const upper = text.toUpperCase();
  for (let i = 0; i < upper.length; i += 1) {
    const code = upper.charCodeAt(i);
    if (code >= 32 && code <= 126) {
      asciiBytes.push(code);
    }
  }
  return buildLaunchpadSysEx([
    0x07,
    loop,
    speed,
    0x01, // RGB colour spec
    Math.max(0, Math.min(127, Math.round(color.r))),
    Math.max(0, Math.min(127, Math.round(color.g))),
    Math.max(0, Math.min(127, Math.round(color.b))),
    ...asciiBytes,
  ]);
}

/** Stop any active Launchpad scrolling text. */
export function buildLaunchpadStopTextSysEx(): number[] {
  return buildLaunchpadSysEx([0x07]);
}

/** Convert 0-based (row 0..7 bottom-to-top, col 0..7 left-to-right) to Programmer Mode note 11..88. */
export function padGridToLaunchpadNote(row: number, col: number): number {
  return (row + 1) * 10 + (col + 1);
}

/** Convert Programmer Mode note 11..88 back to 0-based grid coordinates, or null if outside 8x8. */
export function launchpadNoteToPadGrid(note: number): { row: number; col: number } | null {
  const row = Math.floor(note / 10) - 1;
  const col = (note % 10) - 1;
  if (row >= 0 && row <= 7 && col >= 0 && col <= 7) {
    return { row, col };
  }
  return null;
}

export function isLaunchpadMiniMk3Name(deviceName: string): boolean {
  const lower = deviceName.toLowerCase();
  return (
    lower.includes('launchpad mini') ||
    lower.includes('lpminimk3') ||
    (lower.includes('launchpad') && lower.includes('mk3'))
  );
}

function findMatchingLaunchpadOutputs(allOutputs: MidiDeviceInfo[]): MidiDeviceInfo[] {
  return allOutputs.filter((out) => isLaunchpadMiniMk3Name(out.name));
}

export const launchpadMiniMk3Profile: MidiHardwareProfile = {
  id: 'launchpad-mini-mk3',
  displayName: 'Novation Launchpad Mini [MK3]',
  matchesDevice(deviceName: string, _direction: MidiDeviceDirection): boolean {
    return isLaunchpadMiniMk3Name(deviceName);
  },
  onConnected(_device, send, allOutputs, welcomeText = "BORKK'S BANGER STUDIO"): void {
    const outputs = findMatchingLaunchpadOutputs(allOutputs);
    for (const out of outputs) {
      // 1. Enter Programmer Mode (0x0E, 0x01)
      send(out.id, buildLaunchpadProgrammerModeSysEx(true));
      // 2. Scroll welcome text (0x07)
      send(
        out.id,
        buildLaunchpadTextScrollSysEx(welcomeText, {
          loop: false,
          speed: 12,
          color: { r: 0, g: 120, b: 127 },
        })
      );
    }
  },
  onDisconnecting(_device, send, allOutputs): void {
    const outputs = findMatchingLaunchpadOutputs(allOutputs);
    for (const out of outputs) {
      send(out.id, buildLaunchpadStopTextSysEx());
      // Clean return to Live Mode (0x0E, 0x00)
      send(out.id, buildLaunchpadProgrammerModeSysEx(false));
    }
  },
  parseMessage(msg: RawMidiMessage): MidiNormalizedEvent[] {
    const status = msg.data[0] ?? 0;
    if (status === 0xf0) {
      return [
        {
          type: 'sysex',
          deviceId: msg.deviceId,
          deviceName: msg.deviceName,
          profileId: 'launchpad-mini-mk3',
          data: msg.data,
          timestamp: msg.timestamp,
        },
      ];
    }

    const command = status & 0xf0;
    const channel = status & 0x0f;
    const data1 = msg.data[1] ?? 0;
    const data2 = msg.data[2] ?? 0;

    if (command === 0x90 || command === 0x80) {
      const pressed = command === 0x90 && data2 > 0;
      const grid = launchpadNoteToPadGrid(data1);
      if (grid) {
        return [
          {
            type: 'pad',
            deviceId: msg.deviceId,
            deviceName: msg.deviceName,
            profileId: 'launchpad-mini-mk3',
            row: grid.row,
            col: grid.col,
            note: data1,
            velocity: pressed ? data2 / 127 : 0,
            pressed,
            timestamp: msg.timestamp,
          },
        ];
      }
    }

    if (command === 0xb0) {
      return [
        {
          type: 'cc',
          deviceId: msg.deviceId,
          deviceName: msg.deviceName,
          profileId: 'launchpad-mini-mk3',
          channel,
          controller: data1,
          value: data2 / 127,
          rawValue: data2,
          timestamp: msg.timestamp,
        },
      ];
    }

    return [];
  },
};
