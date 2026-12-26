import type { MidiDeviceDirection, MidiHardwareProfile, MidiProfileId } from '../types';
import {
  keystation61Port2Profile,
  keystation61Profile,
  parseStandardMidiMessage,
} from './keystation61';
import { launchpadMiniMk3Profile } from './launchpadMiniMk3';
import { smk25MiniProfile } from './smk25mini';

export const genericMidiProfile: MidiHardwareProfile = {
  id: 'generic',
  displayName: 'Class-Compliant USB MIDI',
  matchesDevice(): boolean {
    return true;
  },
  parseMessage(msg) {
    return parseStandardMidiMessage(msg, 'generic');
  },
};

export const virtualMidiProfile: MidiHardwareProfile = {
  id: 'virtual',
  displayName: 'Virtual MIDI Controller (PC Keyboard & Pads)',
  keyRange: { min: 36, max: 96 },
  matchesDevice(deviceName: string): boolean {
    return deviceName.toLowerCase().includes('virtual');
  },
  parseMessage(msg) {
    return parseStandardMidiMessage(msg, 'virtual');
  },
};

/** Ordered from most specific hardware profile to generic fallback. */
export const HARDWARE_PROFILES: readonly MidiHardwareProfile[] = [
  keystation61Port2Profile,
  keystation61Profile,
  smk25MiniProfile,
  launchpadMiniMk3Profile,
  virtualMidiProfile,
  genericMidiProfile,
];

export function resolveMidiProfile(
  deviceName: string,
  direction: MidiDeviceDirection,
  isVirtual = false
): MidiHardwareProfile {
  if (isVirtual) return virtualMidiProfile;
  for (const profile of HARDWARE_PROFILES) {
    if (profile.id === 'virtual' || profile.id === 'generic') continue;
    if (profile.matchesDevice(deviceName, direction)) {
      return profile;
    }
  }
  return genericMidiProfile;
}

export function getMidiProfileById(profileId: MidiProfileId): MidiHardwareProfile {
  return HARDWARE_PROFILES.find((p) => p.id === profileId) ?? genericMidiProfile;
}

export {
  keystation61Profile,
  keystation61Port2Profile,
  smk25MiniProfile,
  launchpadMiniMk3Profile,
};
export * from './launchpadMiniMk3';
