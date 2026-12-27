import { create } from 'zustand';
import type { LearnSong } from '../assets/songs/types';
import type { OneShotFxKind } from '../assets/sounds/oneShotFx';
import type { StudioQuantizeMode, StudioTrack } from '../core/audio/StudioEngine';
import type {
  AudioPresetDefinition,
  DrumPadSpec,
  FxModuleId,
  JamLoopDefinition,
} from '../core/audio/types';
import type { ScaleId } from '../core/audio/musicTheory';
import type { AppSettings, MediaAudioDeviceOption } from '../core/config/appSettings';
import type { FrankenChassisId, FrankenKnobPath, FrankenPatch } from '../core/frankensound/types';
import type { SkillBranchId } from '../core/gamification/gamificationEngine';
import type { FeatureKey } from '../core/licensing/FeatureGate';
import type { LearnSessionResult } from '../core/learn/learnEvaluator';
import type { MidiNormalizedEvent } from '../core/midi/types';
import type { DrumPadKind } from '../core/runtime/drumPadDefaults';
import {
  getStudioRuntime,
  type OneFingerChordMode,
  type StudioRuntimeSnapshot,
} from '../core/runtime/StudioRuntime';
import { useProfileStore } from './useProfileStore';

export type KeyboardRangeMode = '61' | '3oct' | '2oct';

export type AppSectionId =
  | 'play'
  | 'frankensound'
  | 'learn'
  | 'studio'
  | 'soundhub'
  | 'profile';

interface StudioStoreState {
  activeSection: AppSectionId;
  initialized: boolean;
  presets: AudioPresetDefinition[];
  factoryFrankenPatches: readonly FrankenPatch[];
  jamLoops: readonly JamLoopDefinition[];
  storageBackend: string;
  licenseTier: string;
  devUnlockAll: boolean;
  showEnStudioTerms: boolean;
  keyboardRange: KeyboardRangeMode;
  selectedScale: ScaleId;
  midiMonitorOpen: boolean;
  bluetoothNoticeDismissed: boolean;
  favoritePresetIds: string[];
  snapshot: StudioRuntimeSnapshot;

  initRuntime: () => Promise<void>;
  setActiveSection: (section: AppSectionId) => void;
  setShowEnStudioTerms: (enabled: boolean) => void;
  setKeyboardRange: (range: KeyboardRangeMode) => void;
  setSelectedScale: (scale: ScaleId) => void;
  setMidiMonitorOpen: (open: boolean) => void;
  dismissBluetoothNotice: () => void;
  setBluetoothNoticeDismissed: (dismissed: boolean) => void;
  updateAppSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  resetAppSettings: () => Promise<AppSettings>;
  enumerateAudioDevices: () => Promise<{
    outputs: MediaAudioDeviceOption[];
    inputs: MediaAudioDeviceOption[];
    sinkIdSupported: boolean;
  }>;
  setMidiDeviceEnabled: (deviceId: string, enabled: boolean) => Promise<void>;
  rescanMidiDevices: () => Promise<void>;
  clearAllMidiLearnMappings: () => void;
  testLaunchpadRgb: () => boolean;
  resetLaunchpadLiveMode: () => boolean;
  panicSilenceAll: () => void;
  playAudioTestTone: () => Promise<void>;
  exportFullBackupJson: () => Blob;
  importFullBackupJson: (text: string) => Promise<boolean>;
  clearWebPwaCache: () => Promise<number>;
  toggleFavoritePreset: (presetId: string) => void;
  setOneFingerMode: (mode: OneFingerChordMode) => void;
  startDrumPadLearn: (kind: DrumPadKind) => void;
  resetDrumPadMappings: () => void;
  syncLaunchpadPlayDrumPads: () => void;
  generateInstantStudioBanger: (style?: 'metal' | 'pixel' | 'cyberpunk' | 'grunge') => Promise<void>;
  getSpectrumLevels: (barCount?: number) => number[];
  getWaveformSamples: () => number[];
  setPlayVoiceMode: (mode: 'preset' | 'franken' | 'sf2') => void;
  triggerOneShotFx: (kind: OneShotFxKind) => Promise<void>;
  triggerDrumPadKind: (kind: DrumPadSpec['kind'] | 'sub808', velocity?: number) => Promise<void>;
  playCalibrationPulse: () => Promise<void>;
  activateSoundFont: (sf2Id: string, sampleIndex?: number) => Promise<boolean>;
  selectFrankenChassis: (chassis: FrankenChassisId) => void;
  loadFrankenPatch: (patch: FrankenPatch, switchToFrankenVoice?: boolean) => void;
  updateFrankenPatch: (updater: (current: FrankenPatch) => FrankenPatch, recordHistory?: boolean) => void;
  setFrankenKnob: (path: FrankenKnobPath, value01: number, recordHistory?: boolean) => void;
  zapFrankenPatch: (chaosPercent: number) => void;
  undoFrankenPatch: () => void;
  redoFrankenPatch: () => void;
  saveCurrentFrankenPatch: (name: string) => Promise<FrankenPatch>;
  deleteUserFrankenPatch: (id: string) => Promise<void>;
  toggleLaunchpadFrankenFaders: (enabled: boolean) => void;
  subscribeMidiEvents: (listener: (event: MidiNormalizedEvent) => void) => () => void;
  playAuxNote: (midiNote: number, durationSec: number, velocity?: number) => void;
  addImportedLearnSong: (song: LearnSong) => Promise<void>;
  deleteImportedLearnSong: (songId: string) => Promise<void>;
  recordLearnResult: (result: LearnSessionResult) => Promise<{ isNewRecord: boolean }>;
  completeAcademyMission: (missionId: string) => Promise<boolean>;
  claimWeeklyBossChallenge: () => Promise<boolean>;
  awardXp: (amount: number, branch: SkillBranchId, dailyCategory?: 'learn' | 'frankensound' | 'play') => Promise<void>;
  startMicRecording: () => Promise<void>;
  stopMicRecording: () => void;
  loadMicSampleFile: (name: string, buffer: ArrayBuffer) => Promise<boolean>;
  setMicTrim: (start: number, end: number) => void;
  normalizeMicSample: () => void;
  reverseMicSample: () => void;
  setMicPitch: (semitones: number) => void;
  setMicFx: (drive: number, reverb: number) => void;
  previewMicSample: () => Promise<void>;
  enableMicChromaticMode: (enabled: boolean) => void;
  sendMicSampleToFrankenStitch: () => boolean;
  toggleStudioPlay: () => Promise<void>;
  triggerStudioRecordCountIn: () => Promise<void>;
  stopStudio: () => void;
  setStudioBpm: (bpm: number) => void;
  setStudioLoopBars: (bars: 1 | 2 | 4 | 8) => void;
  setStudioMetronome: (enabled: boolean) => void;
  setStudioQuantize: (mode: StudioQuantizeMode) => void;
  setStudioProjectName: (name: string) => void;
  selectStudioClipSlot: (trackIdx: number, clipIdx: number) => void;
  toggleStudioClipLaunch: (trackIdx: number, clipIdx: number) => Promise<void>;
  launchStudioScene: (sceneIdx: number) => Promise<void>;
  updateStudioTrack: (trackIdx: number, patch: Partial<StudioTrack>) => void;
  toggleStudioPianoRollNote: (trackIdx: number, clipIdx: number, midi: number, step: number, dur?: number) => Promise<void>;
  clearStudioClip: (trackIdx: number, clipIdx: number) => void;
  loadStudioProject: (projectId: string) => void;
  createNewStudioProject: (name: string) => void;
  saveCurrentStudioProject: () => Promise<void>;
  deleteStudioProject: (projectId: string) => Promise<void>;
  exportStudioWav: (repeats?: number) => Promise<Blob>;
  exportStudioMp3: (repeats?: number) => Promise<Blob>;
  exportStudioMidi: (repeats?: number) => Blob;
  exportStudioProjectJson: () => Blob;
  exportStudioStemsZip: (repeats?: number) => Promise<Blob>;
  importStudioMidiFile: (fileName: string, buffer: ArrayBuffer) => Promise<boolean>;
  importStudioProjectFile: (text: string) => Promise<boolean>;
  importUserAudioToSoundBank: (fileName: string, buffer: ArrayBuffer) => Promise<{ id: string; name: string } | null>;
  exportCurrentFrankenJson: () => Blob;
  exportCurrentFrankenMidi: () => Blob;
  exportCurrentFrankenWav: (mode?: 'note' | 'riff') => Promise<Blob>;
  exportCurrentFrankenMp3: (mode?: 'note' | 'riff') => Promise<Blob>;
  importFrankenPatchText: (text: string) => FrankenPatch | null;
  importAudioSampleIntoFrankenStitch: (fileName: string, buffer: ArrayBuffer) => Promise<boolean>;
  setStudioTrackCount: (count: 8 | 16) => void;
  setStudioLaunchpadBank: (bank: 'A' | 'B') => void;
  isFeatureAllowed: (feature: FeatureKey) => boolean;
  setDevLicenseSimulation: (unlockAll: boolean) => void;
  activateOfflineProKey: (rawKey: string) => boolean;
  exportMyBbsPack: (packName: string) => Blob;
  importBbsPackJson: (text: string) => Promise<{ importedPatches: number; importedSongs: number } | null>;
  getMasterAudioStream: () => MediaStream | null;
  installSoundHubPack: (packId: string) => Promise<boolean>;
  loadSoundFont: (fileName: string, buffer: ArrayBuffer) => Promise<{ bankName: string; isValidSf2: boolean }>;
  restoreAutosaveDraft: () => Promise<void>;
  dismissAutosaveDraft: () => Promise<void>;
  scanHostPlugins: () => Promise<void>;
  addPluginScanFolder: (folderPath: string) => Promise<void>;
  registerExternalWam2: (name: string, uri: string) => void;
  loadHostPlugin: (descriptorId: string) => Promise<boolean>;
  unloadHostPlugin: (instanceId: string) => Promise<void>;
  setHostPluginParam: (instanceId: string, paramId: string, value: number) => Promise<void>;
  setHostPluginBypass: (instanceId: string, bypassed: boolean) => Promise<void>;
  unlockAudio: () => Promise<void>;
  setVirtualMidiEnabled: (enabled: boolean) => void;
  setVirtualOctave: (octave: number) => void;
  selectPreset: (presetId: string) => void;
  setMasterVolume: (volume01: number) => void;
  noteOn: (note: number, velocity?: number) => Promise<void>;
  noteOff: (note: number) => void;
  padTrigger: (row: number, col: number, pressed: boolean) => Promise<void>;
  setPitchBend: (value: number) => void;
  setModWheel: (value01: number) => void;
  sendTestCC: (controller: number, value01: number) => void;
  setFxEnabled: (id: FxModuleId, enabled: boolean) => void;
  setFxAmount: (id: FxModuleId, amount: number) => void;
  setFxSecondary: (id: FxModuleId, secondary: number) => void;
  toggleMidiLearn: (targetId: string, label: string) => void;
  clearMidiLearnMapping: (targetId: string) => void;
  clearMidiLog: () => void;
  setJamLoop: (loopId: string) => void;
  setJamBpm: (bpm: number) => void;
  toggleJam: () => Promise<void>;
  stopJam: () => void;
}

const BT_NOTICE_STORAGE_KEY = 'bbs_bt_latency_notice_dismissed';
const FAVORITES_STORAGE_KEY = 'bbs_favorite_presets_v1';

function readBtNoticeDismissed(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(BT_NOTICE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function readFavoritePresets(): string[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return ['voxel-felt-piano', 'drop-d-numetal-chug', 'boss-battle-lead'];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const initialRuntime = getStudioRuntime();

export const useStudioStore = create<StudioStoreState>((set, get) => ({
  activeSection: 'play',
  initialized: false,
  presets: initialRuntime.getPresets(),
  factoryFrankenPatches: initialRuntime.getFactoryFrankenPatches(),
  jamLoops: initialRuntime.getJamLoops(),
  storageBackend: initialRuntime.storage.backend,
  licenseTier: initialRuntime.featureGate.getSnapshot().tier,
  devUnlockAll: initialRuntime.featureGate.getSnapshot().devUnlockAll,
  showEnStudioTerms: false,
  keyboardRange: '3oct',
  selectedScale: 'none',
  midiMonitorOpen: false,
  bluetoothNoticeDismissed: readBtNoticeDismissed(),
  favoritePresetIds: readFavoritePresets(),
  snapshot: initialRuntime.getSnapshot(),

  initRuntime: async () => {
    if (get().initialized) return;
    set({ initialized: true });
    await useProfileStore.getState().hydrate();
    const activeProfile = useProfileStore.getState().getActiveProfile();
    const runtime = getStudioRuntime();

    runtime.subscribe((snapshot) => {
      set({ snapshot, presets: runtime.getPresets() });
    });

    await runtime.init(activeProfile.studioTitle);
    set({
      presets: runtime.getPresets(),
      jamLoops: runtime.getJamLoops(),
      snapshot: runtime.getSnapshot(),
    });
  },

  setActiveSection: (section) => {
    if (section === 'frankensound') {
      getStudioRuntime().setPlayVoiceMode('franken');
    } else if (section === 'play' && get().snapshot.playVoiceMode === 'franken') {
      // Keep custom franken sound playable if user came from PLAY, otherwise stay synced
    }
    set({ activeSection: section });
  },

  setShowEnStudioTerms: (enabled) => set({ showEnStudioTerms: enabled }),

  setKeyboardRange: (range) => set({ keyboardRange: range }),

  setSelectedScale: (scale) => set({ selectedScale: scale }),

  setMidiMonitorOpen: (open) => set({ midiMonitorOpen: open }),

  dismissBluetoothNotice: () => {
    try {
      window.localStorage.setItem(BT_NOTICE_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
    set({ bluetoothNoticeDismissed: true });
  },

  setBluetoothNoticeDismissed: (dismissed) => {
    try {
      if (dismissed) {
        window.localStorage.setItem(BT_NOTICE_STORAGE_KEY, '1');
      } else {
        window.localStorage.removeItem(BT_NOTICE_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
    set({ bluetoothNoticeDismissed: dismissed });
  },

  updateAppSettings: (patch) => getStudioRuntime().updateAppSettings(patch),
  resetAppSettings: () => getStudioRuntime().resetAppSettings(),
  enumerateAudioDevices: () => getStudioRuntime().enumerateAudioDevices(),
  setMidiDeviceEnabled: (deviceId, enabled) =>
    getStudioRuntime().setMidiDeviceEnabled(deviceId, enabled),
  rescanMidiDevices: () => getStudioRuntime().rescanMidiDevices(),
  clearAllMidiLearnMappings: () => getStudioRuntime().clearAllMidiLearnMappings(),
  testLaunchpadRgb: () => getStudioRuntime().testLaunchpadRgb(),
  resetLaunchpadLiveMode: () => getStudioRuntime().resetLaunchpadLiveMode(),
  panicSilenceAll: () => getStudioRuntime().panicSilenceAll(),
  playAudioTestTone: () => getStudioRuntime().playAudioTestTone(),
  exportFullBackupJson: () => getStudioRuntime().exportFullBackupJson(),
  importFullBackupJson: (text) => getStudioRuntime().importFullBackupJson(text),
  clearWebPwaCache: () => getStudioRuntime().clearWebPwaCache(),

  toggleFavoritePreset: (presetId) => {
    const cur = get().favoritePresetIds;
    const next = cur.includes(presetId) ? cur.filter((id) => id !== presetId) : [...cur, presetId];
    try {
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    set({ favoritePresetIds: next });
  },

  setOneFingerMode: (mode) => getStudioRuntime().setOneFingerMode(mode),
  startDrumPadLearn: (kind) => getStudioRuntime().startDrumPadLearn(kind),
  resetDrumPadMappings: () => getStudioRuntime().resetDrumPadMappings(),
  syncLaunchpadPlayDrumPads: () => getStudioRuntime().syncLaunchpadPlayDrumPads(),
  generateInstantStudioBanger: (style) => getStudioRuntime().generateInstantStudioBanger(style),

  getSpectrumLevels: (barCount = 16) => getStudioRuntime().getSpectrumLevels(barCount),

  getWaveformSamples: () => getStudioRuntime().getWaveformSamples(),

  setPlayVoiceMode: (mode) => getStudioRuntime().setPlayVoiceMode(mode),
  triggerOneShotFx: (kind) => getStudioRuntime().triggerOneShotFx(kind),
  triggerDrumPadKind: (kind, velocity) => getStudioRuntime().triggerDrumPadKind(kind, velocity),
  playCalibrationPulse: () => getStudioRuntime().playCalibrationPulse(),
  activateSoundFont: (sf2Id, idx) => getStudioRuntime().activateSoundFont(sf2Id, idx),

  selectFrankenChassis: (chassis) => getStudioRuntime().selectFrankenChassis(chassis),

  loadFrankenPatch: (patch, switchToFrankenVoice = true) =>
    getStudioRuntime().loadFrankenPatch(patch, switchToFrankenVoice),

  updateFrankenPatch: (updater, recordHistory = true) =>
    getStudioRuntime().updateFrankenPatch(updater, recordHistory),

  setFrankenKnob: (path, value01, recordHistory = false) =>
    getStudioRuntime().setFrankenKnob(path, value01, recordHistory),

  zapFrankenPatch: (chaosPercent) => getStudioRuntime().zapFrankenPatch(chaosPercent),

  undoFrankenPatch: () => getStudioRuntime().undoFrankenPatch(),

  redoFrankenPatch: () => getStudioRuntime().redoFrankenPatch(),

  saveCurrentFrankenPatch: async (name) => {
    const author = useProfileStore.getState().getActiveProfile().name;
    return getStudioRuntime().saveCurrentFrankenPatch(name, author);
  },

  deleteUserFrankenPatch: async (id) => {
    await getStudioRuntime().deleteUserFrankenPatch(id);
  },

  toggleLaunchpadFrankenFaders: (enabled) =>
    getStudioRuntime().toggleLaunchpadFrankenFaders(enabled),

  subscribeMidiEvents: (listener) => getStudioRuntime().subscribeMidiEvents(listener),

  playAuxNote: (midiNote, durationSec, velocity) =>
    getStudioRuntime().playAuxNote(midiNote, durationSec, velocity),

  addImportedLearnSong: (song) => getStudioRuntime().addImportedLearnSong(song),

  deleteImportedLearnSong: (songId) => getStudioRuntime().deleteImportedLearnSong(songId),

  recordLearnResult: (result) => getStudioRuntime().recordLearnResult(result),

  completeAcademyMission: (missionId) => getStudioRuntime().completeAcademyMission(missionId),

  claimWeeklyBossChallenge: () => getStudioRuntime().claimWeeklyBossChallenge(),

  awardXp: async (amount, branch, dailyCategory) => {
    await getStudioRuntime().awardXp(amount, branch, dailyCategory);
  },

  startMicRecording: () => getStudioRuntime().startMicRecording(),
  stopMicRecording: () => getStudioRuntime().stopMicRecording(),
  loadMicSampleFile: (name, buf) => getStudioRuntime().loadMicSampleFile(name, buf),
  setMicTrim: (start, end) => getStudioRuntime().setMicTrim(start, end),
  normalizeMicSample: () => getStudioRuntime().normalizeMicSample(),
  reverseMicSample: () => getStudioRuntime().reverseMicSample(),
  setMicPitch: (semitones) => getStudioRuntime().setMicPitch(semitones),
  setMicFx: (drive, reverb) => getStudioRuntime().setMicFx(drive, reverb),
  previewMicSample: () => getStudioRuntime().previewMicSample(),
  enableMicChromaticMode: (enabled) => getStudioRuntime().enableMicChromaticMode(enabled),
  sendMicSampleToFrankenStitch: () => getStudioRuntime().sendMicSampleToFrankenStitch(),
  toggleStudioPlay: () => getStudioRuntime().toggleStudioPlay(),
  triggerStudioRecordCountIn: () => getStudioRuntime().triggerStudioRecordCountIn(),
  stopStudio: () => getStudioRuntime().stopStudio(),
  setStudioBpm: (bpm) => getStudioRuntime().setStudioBpm(bpm),
  setStudioLoopBars: (bars) => getStudioRuntime().setStudioLoopBars(bars),
  setStudioMetronome: (enabled) => getStudioRuntime().setStudioMetronome(enabled),
  setStudioQuantize: (mode) => getStudioRuntime().setStudioQuantize(mode),
  setStudioProjectName: (name) => getStudioRuntime().setStudioProjectName(name),
  selectStudioClipSlot: (tIdx, cIdx) => getStudioRuntime().selectStudioClipSlot(tIdx, cIdx),
  toggleStudioClipLaunch: (tIdx, cIdx) => getStudioRuntime().toggleStudioClipLaunch(tIdx, cIdx),
  launchStudioScene: (sIdx) => getStudioRuntime().launchStudioScene(sIdx),
  updateStudioTrack: (tIdx, patch) => getStudioRuntime().updateStudioTrack(tIdx, patch),
  toggleStudioPianoRollNote: (tIdx, cIdx, midi, step, dur) =>
    getStudioRuntime().toggleStudioPianoRollNote(tIdx, cIdx, midi, step, dur),
  clearStudioClip: (tIdx, cIdx) => getStudioRuntime().clearStudioClip(tIdx, cIdx),
  loadStudioProject: (id) => getStudioRuntime().loadStudioProject(id),
  createNewStudioProject: (name) => getStudioRuntime().createNewStudioProject(name),
  saveCurrentStudioProject: () => getStudioRuntime().saveCurrentStudioProject(),
  deleteStudioProject: (id) => getStudioRuntime().deleteStudioProject(id),
  exportStudioWav: (repeats) => getStudioRuntime().exportStudioWav(repeats),
  exportStudioMp3: (repeats) => getStudioRuntime().exportStudioMp3(repeats),
  exportStudioMidi: (repeats) => getStudioRuntime().exportStudioMidi(repeats),
  exportStudioProjectJson: () => getStudioRuntime().exportStudioProjectJson(),
  exportStudioStemsZip: (repeats) => getStudioRuntime().exportStudioStemsZip(repeats),
  importStudioMidiFile: async (name, buf) => {
    await getStudioRuntime().importStudioMidiFile(name, buf);
    return true;
  },
  importStudioProjectFile: async (text) => {
    const res = await getStudioRuntime().importStudioProjectFile(text);
    return res !== null;
  },
  importUserAudioToSoundBank: async (name, buf) => {
    const res = await getStudioRuntime().importUserAudioToSoundBank(name, buf);
    set({ presets: getStudioRuntime().getPresets() });
    return res;
  },
  exportCurrentFrankenJson: () => getStudioRuntime().exportCurrentFrankenJson(),
  exportCurrentFrankenMidi: () => getStudioRuntime().exportCurrentFrankenMidi(),
  exportCurrentFrankenWav: (mode) => getStudioRuntime().exportCurrentFrankenWav(mode),
  exportCurrentFrankenMp3: (mode) => getStudioRuntime().exportCurrentFrankenMp3(mode),
  importFrankenPatchText: (text) => getStudioRuntime().importFrankenPatchText(text),
  importAudioSampleIntoFrankenStitch: (name, buf) =>
    getStudioRuntime().importAudioSampleIntoFrankenStitch(name, buf),
  setStudioTrackCount: (count) => getStudioRuntime().setStudioTrackCount(count),
  setStudioLaunchpadBank: (bank) => getStudioRuntime().setStudioLaunchpadBank(bank),
  isFeatureAllowed: (feature) => getStudioRuntime().isFeatureAllowed(feature),
  setDevLicenseSimulation: (unlockAll) => {
    getStudioRuntime().setDevLicenseSimulation(unlockAll);
    const lic = getStudioRuntime().featureGate.getSnapshot();
    set({ devUnlockAll: lic.devUnlockAll, licenseTier: lic.tier });
  },
  activateOfflineProKey: (key) => {
    const ok = getStudioRuntime().activateOfflineProKey(key);
    const lic = getStudioRuntime().featureGate.getSnapshot();
    set({ devUnlockAll: lic.devUnlockAll, licenseTier: lic.tier });
    return ok;
  },
  exportMyBbsPack: (name) =>
    getStudioRuntime().exportMyBbsPack(name, useProfileStore.getState().getActiveProfile().name),
  importBbsPackJson: (text) => getStudioRuntime().importBbsPackJson(text),
  getMasterAudioStream: () => getStudioRuntime().getMasterAudioStream(),
  installSoundHubPack: async (packId) => {
    const ok = await getStudioRuntime().installSoundHubPack(packId);
    set({ presets: getStudioRuntime().getPresets() });
    return ok;
  },
  loadSoundFont: (fileName, buffer) => getStudioRuntime().loadSoundFont(fileName, buffer),
  restoreAutosaveDraft: () => getStudioRuntime().restoreAutosaveDraft(),
  dismissAutosaveDraft: () => getStudioRuntime().dismissAutosaveDraft(),
  scanHostPlugins: async () => {
    await getStudioRuntime().scanHostPlugins();
  },
  addPluginScanFolder: (p) => getStudioRuntime().addPluginScanFolder(p),
  registerExternalWam2: (name, uri) => {
    getStudioRuntime().registerExternalWam2(name, uri);
  },
  loadHostPlugin: (id) => getStudioRuntime().loadHostPlugin(id),
  unloadHostPlugin: (id) => getStudioRuntime().unloadHostPlugin(id),
  setHostPluginParam: (instId, paramId, val) =>
    getStudioRuntime().setHostPluginParam(instId, paramId, val),
  setHostPluginBypass: (instId, bypassed) =>
    getStudioRuntime().setHostPluginBypass(instId, bypassed),

  unlockAudio: async () => {
    await getStudioRuntime().unlockAudio();
  },

  setVirtualMidiEnabled: (enabled) => {
    getStudioRuntime().setVirtualMidiEnabled(enabled);
  },

  setVirtualOctave: (octave) => {
    getStudioRuntime().setVirtualOctave(octave);
  },

  selectPreset: (presetId) => {
    getStudioRuntime().selectPreset(presetId);
  },

  setMasterVolume: (volume01) => {
    getStudioRuntime().setMasterVolume(volume01);
  },

  noteOn: async (note, velocity) => {
    await getStudioRuntime().uiNoteOn(note, velocity);
  },

  noteOff: (note) => {
    getStudioRuntime().uiNoteOff(note);
  },

  padTrigger: async (row, col, pressed) => {
    await getStudioRuntime().uiPadTrigger(row, col, pressed);
  },

  setPitchBend: (value) => {
    getStudioRuntime().uiSetPitchBend(value);
  },

  setModWheel: (value01) => {
    getStudioRuntime().uiSetModWheel(value01);
  },

  sendTestCC: (controller, value01) => {
    getStudioRuntime().uiSendTestCC(controller, value01);
  },

  setFxEnabled: (id, enabled) => {
    getStudioRuntime().setFxEnabled(id, enabled);
  },

  setFxAmount: (id, amount) => {
    getStudioRuntime().setFxAmount(id, amount);
  },

  setFxSecondary: (id, secondary) => {
    getStudioRuntime().setFxSecondary(id, secondary);
  },

  toggleMidiLearn: (targetId, label) => {
    getStudioRuntime().startMidiLearn(targetId, label);
  },

  clearMidiLearnMapping: (targetId) => {
    getStudioRuntime().clearMidiLearnMapping(targetId);
  },

  clearMidiLog: () => {
    getStudioRuntime().clearMidiLog();
  },

  setJamLoop: (loopId) => {
    getStudioRuntime().setJamLoop(loopId);
  },

  setJamBpm: (bpm) => {
    getStudioRuntime().setJamBpm(bpm);
  },

  toggleJam: async () => {
    await getStudioRuntime().toggleJam();
  },

  stopJam: () => {
    getStudioRuntime().stopJam();
  },
}));
