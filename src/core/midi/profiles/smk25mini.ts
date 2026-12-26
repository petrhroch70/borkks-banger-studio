import type {
  MidiDeviceDirection,
  MidiHardwareProfile,
  MidiNormalizedEvent,
  RawMidiMessage,
} from '../types';
import { parseStandardMidiMessage } from './keystation61';

/**
 * M-VAVE SMK-25 MINI
 * - 25 mini keys (default C3=48 to C5=72)
 * - 360° endless rotary encoder (commonly CC 14 / 16 / 30 or configured CC; supports relative & absolute values)
 * - Pitch / Mod / Sustain buttons
 */
const SMK25_ENCODER_CCS = new Set([14, 16, 20, 30, 74]);

export const smk25MiniProfile: MidiHardwareProfile = {
  id: 'smk25mini',
  displayName: 'M-VAVE SMK-25 MINI',
  keyRange: { min: 48, max: 72 },
  matchesDevice(deviceName: string, _direction: MidiDeviceDirection): boolean {
    const lower = deviceName.toLowerCase();
    return (
      lower.includes('smk-25') ||
      lower.includes('smk25') ||
      lower.includes('m-vave') ||
      lower.includes('sinco')
    );
  },
  parseMessage(msg: RawMidiMessage): MidiNormalizedEvent[] {
    const events = parseStandardMidiMessage(msg, 'smk25mini');
    return events.map((ev) => {
      if (ev.type === 'cc' && !ev.semantic && SMK25_ENCODER_CCS.has(ev.controller)) {
        // Detect relative encoder encodings (65..72 = +delta, 56..63 = -delta) while preserving absolute fallback
        let delta: number | undefined;
        if (ev.rawValue >= 65 && ev.rawValue <= 72) {
          delta = ev.rawValue - 64;
        } else if (ev.rawValue >= 56 && ev.rawValue <= 63) {
          delta = ev.rawValue - 64;
        }
        return {
          ...ev,
          semantic: 'encoder' as const,
          delta,
        };
      }
      return ev;
    });
  },
};
