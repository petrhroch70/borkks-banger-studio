export type VelocityCurveMode = 'linear' | 'soft' | 'hard' | 'fixed100';
export type AudioLatencyMode = 'interactive' | 'balanced' | 'playback';
export type ConcertPitchHz = 440 | 432 | 442;

export interface AppSettings {
  audioOutputDeviceId: string; // '' = system default
  audioInputDeviceId: string; // '' = system default mic
  latencyMode: AudioLatencyMode;
  concertPitchHz: ConcertPitchHz;
  velocityCurve: VelocityCurveMode;
  globalTranspose: number; // -12..+12 semitones
  disabledMidiDeviceIds: string[];
  showTooltips: boolean;
}

export interface MediaAudioDeviceOption {
  deviceId: string;
  label: string;
  kind: 'audiooutput' | 'audioinput';
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  audioOutputDeviceId: '',
  audioInputDeviceId: '',
  latencyMode: 'interactive',
  concertPitchHz: 440,
  velocityCurve: 'linear',
  globalTranspose: 0,
  disabledMidiDeviceIds: [],
  showTooltips: true,
};

/**
 * Applies a musical MIDI velocity curve (0..1 -> 0..1) cleanly without NaN or clipping.
 */
export function applyVelocityCurve(velocity01: number, curve: VelocityCurveMode): number {
  const clamped = Math.max(0.01, Math.min(1, Number.isFinite(velocity01) ? velocity01 : 0.8));
  switch (curve) {
    case 'soft':
      // Easier to reach loud dynamics on light/budget keyboards
      return Math.min(1, Math.pow(clamped, 0.65));
    case 'hard':
      // More fine control in quiet dynamics (piano/expressive play)
      return Math.max(0.05, Math.pow(clamped, 1.6));
    case 'fixed100':
      return 100 / 127;
    case 'linear':
    default:
      return clamped;
  }
}

export function clampTranspose(semitones: number): number {
  if (!Number.isFinite(semitones)) return 0;
  return Math.max(-12, Math.min(12, Math.round(semitones)));
}

export function sanitizeAppSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEFAULT_APP_SETTINGS);
  }
  const obj = raw as Record<string, unknown>;
  const latencyMode: AudioLatencyMode =
    obj.latencyMode === 'balanced' || obj.latencyMode === 'playback' ? obj.latencyMode : 'interactive';
  const concertPitchHz: ConcertPitchHz =
    obj.concertPitchHz === 432 || obj.concertPitchHz === 442 ? obj.concertPitchHz : 440;
  const velocityCurve: VelocityCurveMode =
    obj.velocityCurve === 'soft' || obj.velocityCurve === 'hard' || obj.velocityCurve === 'fixed100'
      ? obj.velocityCurve
      : 'linear';

  return {
    audioOutputDeviceId: typeof obj.audioOutputDeviceId === 'string' ? obj.audioOutputDeviceId : '',
    audioInputDeviceId: typeof obj.audioInputDeviceId === 'string' ? obj.audioInputDeviceId : '',
    latencyMode,
    concertPitchHz,
    velocityCurve,
    globalTranspose: clampTranspose(Number(obj.globalTranspose ?? 0)),
    disabledMidiDeviceIds: Array.isArray(obj.disabledMidiDeviceIds)
      ? obj.disabledMidiDeviceIds.filter((x): x is string => typeof x === 'string')
      : [],
    showTooltips: typeof obj.showTooltips === 'boolean' ? obj.showTooltips : true,
  };
}

export async function enumerateMediaAudioDevices(): Promise<{
  outputs: MediaAudioDeviceOption[];
  inputs: MediaAudioDeviceOption[];
}> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.enumerateDevices !== 'function'
  ) {
    return { outputs: [], inputs: [] };
  }
  try {
    const list = await navigator.mediaDevices.enumerateDevices();
    const outputs: MediaAudioDeviceOption[] = [];
    const inputs: MediaAudioDeviceOption[] = [];
    let outIdx = 1;
    let inIdx = 1;
    for (const dev of list) {
      if (dev.kind === 'audiooutput' && dev.deviceId) {
        outputs.push({
          deviceId: dev.deviceId,
          label: dev.label || `Audio Output ${outIdx++}`,
          kind: 'audiooutput',
        });
      } else if (dev.kind === 'audioinput' && dev.deviceId) {
        inputs.push({
          deviceId: dev.deviceId,
          label: dev.label || `Microphone ${inIdx++}`,
          kind: 'audioinput',
        });
      }
    }
    return { outputs, inputs };
  } catch {
    return { outputs: [], inputs: [] };
  }
}
