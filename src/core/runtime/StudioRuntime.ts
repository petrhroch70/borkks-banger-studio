import type { LearnSong } from '../../assets/songs/types';
import { ONE_SHOT_FX_BANK, type OneShotFxKind } from '../../assets/sounds/oneShotFx';
import { AudioEngine } from '../audio/AudioEngine';
import { MicSampler, type MicSamplerState } from '../audio/MicSampler';
import {
  createDemoStudioProjects,
  createEmptyProject,
  StudioEngine,
  type StudioEngineState,
  type StudioProject,
  type StudioQuantizeMode,
  type StudioTrack,
} from '../audio/StudioEngine';
import type {
  AudioPresetDefinition,
  DrumPadSpec,
  FxModuleId,
  FxRackState,
  JamLoopDefinition,
  SoundFontMetadata,
} from '../audio/types';
import { exportStudioProjectToMp3 } from '../audio/mp3Encoder';
import {
  exportStudioProjectToJson,
  exportStudioProjectToMidi,
  importMidiToStudioProject,
  parseStudioProjectJson,
} from '../audio/studioMidiIo';
import { exportStudioStemsZip } from '../audio/StemsExporter';
import { exportStudioProjectToWav } from '../audio/wavExporter';
import {
  exportFrankenPatchToJson,
  exportFrankenPatchToMidi,
  exportFrankenPatchToMp3,
  exportFrankenPatchToWav,
  importFrankenPatchFromText,
} from '../frankensound/frankenIo';
import type { LearnSessionResult, SongBestRecord } from '../learn/learnEvaluator';
import {
  CHASSIS_FADER_TARGETS,
  FACTORY_FRANKEN_PATCHES,
  getDefaultPatchForChassis,
  getFrankenKnobValue,
  mutatePatch,
  PatchHistory,
  setFrankenKnobValue,
  type FrankenChassisId,
  type FrankenKnobPath,
  type FrankenPatch,
} from '../frankensound';
import {
  ACADEMY_MISSIONS,
  createInitialGamificationState,
  getCurrentWeeklyBoss,
  getRankForXp,
  normalizeDailyState,
  type GamificationState,
  type SkillBranchId,
} from '../gamification/gamificationEngine';
import { FeatureGate, type FeatureKey, type LicenseSnapshot } from '../licensing/FeatureGate';
import { MultiMidiRouter } from '../midi/MultiMidiRouter';
import { TauriMidiAdapter } from '../midi/TauriMidiAdapter';
import { VirtualMidiAdapter } from '../midi/VirtualMidiAdapter';
import { WebMidiAdapter } from '../midi/WebMidiAdapter';
import { isTauriEnv } from '../storage/TauriStorageAdapter';
import type {
  MidiDeviceInfo,
  MidiLearnMapping,
  MidiLogEntry,
  MidiNormalizedEvent,
} from '../midi/types';
import type { PluginDescriptor, PluginParameterInfo } from '../plugins/PluginHostAdapter';
import {
  HybridPluginHostAdapter,
  type NativeScannedPluginInfo,
} from '../plugins/WebPluginHost';
import {
  DEFAULT_APP_SETTINGS,
  enumerateMediaAudioDevices,
  sanitizeAppSettings,
  type AppSettings,
  type MediaAudioDeviceOption,
} from '../config/appSettings';
import { createBbsPackBlob, parseBbsPackJson } from '../storage/bbsPack';
import { SOUND_HUB_CATALOG } from '../storage/soundHubCatalog';
import {
  DEFAULT_DRUM_PAD_MIDI_MAP,
  type DrumPadKind,
} from './drumPadDefaults';
import { createStorageAdapter, type StorageAdapter } from '../storage/StorageAdapter';

export type OneFingerChordMode = 'off' | 'power' | 'minor' | 'major';

export interface StudioRuntimeSnapshot {
  audioUnlocked: boolean;
  webMidiSupported: boolean;
  virtualMidiEnabled: boolean;
  virtualOctave: number;
  activePresetId: string;
  hdLoadingPresetId: string | null;
  loadedHdPresetIds: string[];
  oneFingerMode: OneFingerChordMode;
  drumPadMidiNotes: Record<DrumPadKind, number>;
  learningDrumPadKind: DrumPadKind | null;
  lastTriggeredDrumPad: { kind: DrumPadKind; seq: number } | null;
  masterVolume: number;
  pitchBend: number;
  modWheel: number;
  sustainDown: boolean;
  activeNotes: number[];
  activeNoteVelocities: Record<number, number>;
  devices: MidiDeviceInfo[];
  midiLog: MidiLogEntry[];
  fx: FxRackState;
  learningTargetId: string | null;
  midiLearnMappings: MidiLearnMapping[];
  jamLoopId: string;
  jamBpm: number;
  jamPlaying: boolean;
  jamStep: number;
  loadedSoundFonts: SoundFontMetadata[];
  playVoiceMode: 'preset' | 'franken' | 'sf2';
  activeSf2Name: string | null;
  activeFrankenPatch: FrankenPatch;
  userFrankenPatches: FrankenPatch[];
  canUndoFranken: boolean;
  canRedoFranken: boolean;
  launchpadFadersActive: boolean;
  importedSongs: LearnSong[];
  songRecords: Record<string, SongBestRecord>;
  gamification: GamificationState;
  micSampler: MicSamplerState;
  micChromaticActive: boolean;
  studio: StudioEngineState;
  savedStudioProjects: StudioProject[];
  installedPackIds: string[];
  autosaveAvailable: boolean;
  scannedPlugins: NativeScannedPluginInfo[];
  pluginScanDirs: string[];
  activeInsertPlugins: Array<{
    instanceId: string;
    descriptorId: string;
    name: string;
    format: string;
    bypassed: boolean;
    params: PluginParameterInfo[];
  }>;
  license: LicenseSnapshot;
  settings: AppSettings;
  audioOutputSelectionSupported: boolean;
}

/**
 * Central application runtime facade.
 * Connects AudioEngine, MultiMidiRouter (WebMidiAdapter + VirtualMidiAdapter),
 * StorageAdapter, FeatureGate, and PluginHostAdapter.
 * React UI interacts exclusively with this runtime (through Zustand stores),
 * never importing Tone.js or Web MIDI directly.
 */
export class StudioRuntime {
  readonly audio: AudioEngine;
  readonly midiRouter: MultiMidiRouter;
  readonly webMidi: WebMidiAdapter;
  readonly tauriMidi: TauriMidiAdapter;
  readonly virtualMidi: VirtualMidiAdapter;
  readonly storage: StorageAdapter;
  readonly featureGate: FeatureGate;
  readonly pluginHost: HybridPluginHostAdapter;
  readonly micSampler: MicSampler;
  readonly studioEngine: StudioEngine;

  private initialized = false;
  private activeNotes = new Set<number>();
  private activeNoteVelocities = new Map<number, number>();
  private oneFingerMode: OneFingerChordMode = 'off';
  private oneFingerHeldMap = new Map<number, number[]>();
  private drumPadMidiNotes: Record<DrumPadKind, number> = { ...DEFAULT_DRUM_PAD_MIDI_MAP };
  private learningDrumPadKind: DrumPadKind | null = null;
  private lastTriggeredDrumPad: { kind: DrumPadKind; seq: number } | null = null;
  private drumPadSeq = 0;
  private pitchBend = 0;
  private modWheel = 0;
  private sustainDown = false;
  private jamStep = 0;
  private activeFrankenPatch: FrankenPatch = getDefaultPatchForChassis('mug-61');
  private userFrankenPatches: FrankenPatch[] = [];
  private frankenHistory = new PatchHistory(25);
  private launchpadFadersActive = false;
  private importedSongs: LearnSong[] = [];
  private songRecords: Record<string, SongBestRecord> = {};
  private gamification: GamificationState = createInitialGamificationState();
  private micChromaticActive = false;
  private savedStudioProjects: StudioProject[] = createDemoStudioProjects();
  private installedPackIds: string[] = [];
  private scannedPlugins: NativeScannedPluginInfo[] = [];
  private activeInsertPlugins: StudioRuntimeSnapshot['activeInsertPlugins'] = [];
  private autosaveDraft: { project: StudioProject; frankenPatch: FrankenPatch; savedAt: number } | null = null;
  private settings: AppSettings = structuredClone(DEFAULT_APP_SETTINGS);
  private autosaveDirty = false;
  private autosaveTimer: ReturnType<typeof setInterval> | null = null;
  private sessionTimer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<(snapshot: StudioRuntimeSnapshot) => void>();
  private cleanupFns: Array<() => void> = [];

  constructor() {
    this.audio = new AudioEngine();
    this.midiRouter = new MultiMidiRouter();
    this.webMidi = new WebMidiAdapter();
    this.tauriMidi = new TauriMidiAdapter();
    this.virtualMidi = new VirtualMidiAdapter();
    this.storage = createStorageAdapter();
    this.featureGate = new FeatureGate();
    this.pluginHost = new HybridPluginHostAdapter();
    this.micSampler = new MicSampler();
    this.studioEngine = new StudioEngine(this.savedStudioProjects[0]);
  }

  async init(welcomeBannerText?: string): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    if (welcomeBannerText) {
      this.midiRouter.setWelcomeBannerText(welcomeBannerText);
    }

    // Wire normalized MIDI events -> AudioEngine + UI snapshot
    this.cleanupFns.push(
      this.midiRouter.onEvent((event) => this.handleMidiEvent(event)),
      this.midiRouter.onDevicesChange(() => this.emitSnapshot()),
      this.midiRouter.onLogChange(() => this.emitSnapshot()),
      this.midiRouter.onLearnStateChange(() => this.emitSnapshot()),
      this.midiRouter.onLearnApplied(({ mapping, value, delta }) => {
        if (mapping.targetId.startsWith('fx.')) {
          const moduleId = mapping.targetId.slice(3) as FxModuleId;
          if (delta !== undefined) {
            this.audio.nudgeFxAmount(moduleId, delta);
          } else {
            this.audio.setFxAmount(moduleId, value);
          }
          this.emitSnapshot();
        } else if (mapping.targetId.startsWith('franken.')) {
          const path = mapping.targetId.slice(8) as FrankenKnobPath;
          const current = getFrankenKnobValue(this.activeFrankenPatch, path);
          const nextVal = delta !== undefined ? current + delta * 0.03 : value;
          this.setFrankenKnob(path, nextVal, false);
        }
      })
    );

    this.pluginHost.setParameterChangeCallback((instanceId, descriptorId, params, bypassed) => {
      this.audio.applyWam2InsertParams(descriptorId, params, bypassed);
      this.activeInsertPlugins = this.activeInsertPlugins.map((slot) =>
        slot.instanceId === instanceId ? { ...slot, params, bypassed } : slot
      );
      this.emitSnapshot();
    });
    this.scannedPlugins = await this.pluginHost.scanPlugins();

    await this.loadUserFrankenPatches();
    await this.loadLearnData();
    await this.loadGamificationData();
    await this.loadStudioProjects();
    await this.loadInstalledSoundPacks();
    await this.loadAutosaveDraft();
    await this.loadAppSettings();
    this.audio.applyFrankenPatch(this.activeFrankenPatch);

    this.cleanupFns.push(
      this.audio.hdSamples.subscribe(() => this.emitSnapshot()),
      this.micSampler.subscribe(() => this.emitSnapshot()),
      this.studioEngine.subscribe(() => {
        this.autosaveDirty = true;
        this.emitSnapshot();
      })
    );

    // Silent 30s Autosave for active Studio project and Frankensound patch
    this.autosaveTimer = setInterval(() => {
      if (this.autosaveDirty) {
        this.autosaveDirty = false;
        void this.storage.set('autosave', 'draft-v1', {
          project: this.studioEngine.getState().project,
          frankenPatch: this.activeFrankenPatch,
          savedAt: Date.now(),
        });
      }
    }, 30000);

    // Track active studio minutes every 60 seconds
    this.sessionTimer = setInterval(() => {
      if (this.audio.isUnlocked()) {
        this.gamification = {
          ...this.gamification,
          minutesPlayed: this.gamification.minutesPlayed + 1,
        };
        void this.persistGamification();
        this.emitSnapshot();
      }
    }, 60000);

    if (isTauriEnv() && this.tauriMidi.isSupported()) {
      await this.midiRouter.registerAdapter(this.tauriMidi);
    } else {
      await this.midiRouter.registerAdapter(this.webMidi);
    }
    await this.midiRouter.registerAdapter(this.virtualMidi);

    // Enable Virtual MIDI automatically if no physical hardware MIDI input is connected
    const hasHardwareIn =
      this.tauriMidi.getInputs().length > 0 || this.webMidi.getInputs().length > 0;
    if (!hasHardwareIn) {
      this.virtualMidi.setEnabled(true);
    }

    // Ensure Launchpad returns cleanly to Live Mode on tab close
    if (typeof window !== 'undefined') {
      const beforeUnload = () => {
        void this.midiRouter.dispose();
      };
      window.addEventListener('beforeunload', beforeUnload);
      this.cleanupFns.push(() => window.removeEventListener('beforeunload', beforeUnload));
    }

    this.emitSnapshot();
  }

  subscribe(listener: (snapshot: StudioRuntimeSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getPresets(): AudioPresetDefinition[] {
    return this.audio.getPresets();
  }

  getJamLoops(): readonly JamLoopDefinition[] {
    return this.audio.getJamLoops();
  }

  getSnapshot(): StudioRuntimeSnapshot {
    const activeLoops = this.audio.getJamLoops();
    const defaultLoop = activeLoops[0];
    return {
      audioUnlocked: this.audio.isUnlocked(),
      webMidiSupported: this.tauriMidi.isSupported() || this.webMidi.isSupported(),
      virtualMidiEnabled: this.virtualMidi.isEnabled(),
      virtualOctave: this.virtualMidi.getBaseOctave(),
      activePresetId: this.audio.getActivePreset().id,
      hdLoadingPresetId: this.audio.hdSamples.getState().loadingPresetId,
      loadedHdPresetIds: this.audio.hdSamples.getState().loadedHdPresetIds,
      oneFingerMode: this.oneFingerMode,
      drumPadMidiNotes: { ...this.drumPadMidiNotes },
      learningDrumPadKind: this.learningDrumPadKind,
      lastTriggeredDrumPad: this.lastTriggeredDrumPad,
      masterVolume: this.audio.getMasterVolume(),
      pitchBend: this.pitchBend,
      modWheel: this.modWheel,
      sustainDown: this.sustainDown,
      activeNotes: Array.from(this.activeNotes).sort((a, b) => a - b),
      activeNoteVelocities: Object.fromEntries(this.activeNoteVelocities.entries()),
      devices: this.midiRouter.getDevices(),
      midiLog: this.midiRouter.getLog(),
      fx: this.audio.getFxState(),
      learningTargetId: this.midiRouter.getLearningTargetId(),
      midiLearnMappings: this.midiRouter.getMidiLearnMappings(),
      jamLoopId: this.jamLoopIdCache ?? defaultLoop?.id ?? 'classic-metal',
      jamBpm: this.jamBpmCache ?? defaultLoop?.defaultBpm ?? 140,
      jamPlaying: this.audio.isJamPlaying(),
      jamStep: this.jamStep,
      loadedSoundFonts: this.audio.soundFonts.getLoadedSoundFonts(),
      playVoiceMode: this.audio.getPlayVoiceMode(),
      activeSf2Name: this.audio.getActiveSf2Name(),
      activeFrankenPatch: this.activeFrankenPatch,
      userFrankenPatches: this.userFrankenPatches,
      canUndoFranken: this.frankenHistory.canUndo(),
      canRedoFranken: this.frankenHistory.canRedo(),
      launchpadFadersActive: this.launchpadFadersActive,
      importedSongs: this.importedSongs,
      songRecords: this.songRecords,
      gamification: this.gamification,
      micSampler: this.micSampler.getState(),
      micChromaticActive: this.micChromaticActive,
      studio: this.studioEngine.getState(),
      savedStudioProjects: this.savedStudioProjects,
      installedPackIds: this.installedPackIds,
      autosaveAvailable: this.autosaveDraft !== null,
      scannedPlugins: this.scannedPlugins,
      pluginScanDirs: this.pluginHost.getCapabilities().scanDirectories,
      activeInsertPlugins: this.activeInsertPlugins,
      license: this.featureGate.getSnapshot(),
      settings: this.settings,
      audioOutputSelectionSupported: this.audio.isAudioOutputSelectionSupported(),
    };
  }

  private jamLoopIdCache: string | null = null;
  private jamBpmCache: number | null = null;
  private jamStepBound = false;

  async unlockAudio(): Promise<boolean> {
    const ok = await this.audio.unlock();
    if (ok) {
      if (this.settings.audioOutputDeviceId) {
        void this.audio.setAudioOutputDevice(this.settings.audioOutputDeviceId);
      }
      const masterBus = this.audio.getMasterInputNode();
      this.micSampler.connectToDestination(masterBus);
      this.studioEngine.attachAudioAndMidi(
        masterBus,
        this.midiRouter,
        this.micSampler,
        (instrumentId, midi, velocity, durSec) =>
          this.audio.triggerTrackInstrumentNote(instrumentId, midi, velocity, durSec),
        (instrumentId) => this.audio.preloadInstrumentById(instrumentId)
      );
    }
    if (ok && !this.jamStepBound) {
      this.jamStepBound = true;
      this.cleanupFns.push(
        this.audio.onJamStep((step) => {
          this.jamStep = step;
          this.emitSnapshot();
        })
      );
    }
    this.emitSnapshot();
    return ok;
  }

  setVirtualMidiEnabled(enabled: boolean): void {
    this.virtualMidi.setEnabled(enabled);
    this.emitSnapshot();
  }

  setVirtualOctave(octave: number): void {
    this.virtualMidi.setBaseOctave(octave);
    this.emitSnapshot();
  }

  getSpectrumLevels(barCount = 16): number[] {
    return this.audio.getSpectrumLevels(barCount);
  }

  getWaveformSamples(): number[] {
    return this.audio.getWaveformSamples();
  }

  getFactoryFrankenPatches(): readonly FrankenPatch[] {
    return FACTORY_FRANKEN_PATCHES;
  }

  setPlayVoiceMode(mode: 'preset' | 'franken' | 'sf2'): void {
    this.audio.setPlayVoiceMode(mode);
    if (mode === 'franken') {
      this.audio.applyFrankenPatch(this.activeFrankenPatch);
    }
    this.emitSnapshot();
  }

  async triggerOneShotFx(kind: OneShotFxKind): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    this.audio.triggerOneShotFx(kind);
  }

  async triggerDrumPadKind(
    kind: DrumPadSpec['kind'] | 'sub808',
    velocity = 0.88
  ): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    this.audio.triggerDrumPadKind(kind, velocity);
    if (kind in this.drumPadMidiNotes) {
      this.drumPadSeq += 1;
      this.lastTriggeredDrumPad = { kind: kind as DrumPadKind, seq: this.drumPadSeq };
      this.emitSnapshot();
    }
  }

  setOneFingerMode(mode: OneFingerChordMode): void {
    // Release any currently expanded chord notes cleanly before switching mode
    for (const notes of this.oneFingerHeldMap.values()) {
      for (const n of notes) {
        this.activeNotes.delete(n);
        this.activeNoteVelocities.delete(n);
        this.audio.noteOff(n);
      }
    }
    this.oneFingerHeldMap.clear();
    this.oneFingerMode = mode;
    this.emitSnapshot();
  }

  startDrumPadLearn(kind: DrumPadKind): void {
    this.learningDrumPadKind = this.learningDrumPadKind === kind ? null : kind;
    this.emitSnapshot();
  }

  resetDrumPadMappings(): void {
    this.drumPadMidiNotes = { ...DEFAULT_DRUM_PAD_MIDI_MAP };
    this.learningDrumPadKind = null;
    this.syncLaunchpadPlayDrumPads();
    this.emitSnapshot();
  }

  /** Lights up the bottom row of a connected Launchpad Mini [MK3] to mirror the 8 studio drum pads. */
  syncLaunchpadPlayDrumPads(): void {
    const colors: Readonly<Record<DrumPadKind, { r: number; g: number; b: number }>> = {
      kick: { r: 127, g: 18, b: 38 },
      snare: { r: 127, g: 55, b: 8 },
      hihatClosed: { r: 120, g: 105, b: 10 },
      hihatOpen: { r: 75, g: 120, b: 20 },
      tomLow: { r: 12, g: 105, b: 120 },
      tomHigh: { r: 22, g: 85, b: 127 },
      crash: { r: 85, g: 35, b: 127 },
      sub808: { r: 120, g: 24, b: 85 },
    };
    (Object.keys(this.drumPadMidiNotes) as DrumPadKind[]).forEach((kind) => {
      const note = this.drumPadMidiNotes[kind];
      this.midiRouter.setLaunchpadPadRgb(note, colors[kind]);
    });
  }

  async generateInstantStudioBanger(
    style?: 'metal' | 'pixel' | 'cyberpunk' | 'grunge'
  ): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    this.studioEngine.generateInstantBanger(style);
  }

  async playCalibrationPulse(): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    this.audio.playCalibrationPulse();
  }

  async activateSoundFont(sf2Id: string, sampleIndex = 0): Promise<boolean> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    const ok = this.audio.activateSoundFontSample(sf2Id, sampleIndex);
    this.emitSnapshot();
    return ok;
  }

  selectFrankenChassis(chassis: FrankenChassisId): void {
    if (this.activeFrankenPatch.chassis === chassis) return;
    this.frankenHistory.push(this.activeFrankenPatch);
    this.activeFrankenPatch = {
      ...this.activeFrankenPatch,
      chassis,
    };
    this.audio.applyFrankenPatch(this.activeFrankenPatch);
    this.audio.setPlayVoiceMode('franken');
    if (this.launchpadFadersActive) {
      this.syncLaunchpadFrankenFaders();
    }
    this.emitSnapshot();
  }

  loadFrankenPatch(patch: FrankenPatch, switchToFrankenVoice = true): void {
    this.frankenHistory.push(this.activeFrankenPatch);
    this.activeFrankenPatch = structuredClone(patch);
    this.audio.applyFrankenPatch(this.activeFrankenPatch);
    if (switchToFrankenVoice) {
      this.audio.setPlayVoiceMode('franken');
    }
    this.emitSnapshot();
  }

  updateFrankenPatch(updater: (current: FrankenPatch) => FrankenPatch, recordHistory = true): void {
    if (recordHistory) {
      this.frankenHistory.push(this.activeFrankenPatch);
    }
    this.activeFrankenPatch = updater(structuredClone(this.activeFrankenPatch));
    this.audio.applyFrankenPatch(this.activeFrankenPatch);
    this.emitSnapshot();
  }

  setFrankenKnob(path: FrankenKnobPath, value01: number, recordHistory = false): void {
    if (recordHistory) {
      this.frankenHistory.push(this.activeFrankenPatch);
    }
    this.activeFrankenPatch = setFrankenKnobValue(this.activeFrankenPatch, path, value01);
    this.autosaveDirty = true;
    this.audio.applyFrankenPatch(this.activeFrankenPatch);
    this.emitSnapshot();
  }

  zapFrankenPatch(chaosPercent: number): void {
    this.frankenHistory.push(this.activeFrankenPatch);
    this.activeFrankenPatch = mutatePatch(this.activeFrankenPatch, chaosPercent);
    this.audio.applyFrankenPatch(this.activeFrankenPatch);
    this.audio.setPlayVoiceMode('franken');
    this.emitSnapshot();
  }

  undoFrankenPatch(): void {
    const prev = this.frankenHistory.undo(this.activeFrankenPatch);
    if (!prev) return;
    this.activeFrankenPatch = prev;
    this.audio.applyFrankenPatch(this.activeFrankenPatch);
    this.emitSnapshot();
  }

  redoFrankenPatch(): void {
    const next = this.frankenHistory.redo(this.activeFrankenPatch);
    if (!next) return;
    this.activeFrankenPatch = next;
    this.audio.applyFrankenPatch(this.activeFrankenPatch);
    this.emitSnapshot();
  }

  async saveCurrentFrankenPatch(name: string, author: string): Promise<FrankenPatch> {
    const cleanName = name.trim() || this.activeFrankenPatch.name || 'Custom Banger';
    const saved: FrankenPatch = {
      ...structuredClone(this.activeFrankenPatch),
      id: `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      author: author || 'Borkk',
      isFactory: false,
      createdAt: Date.now(),
    };
    this.userFrankenPatches = [saved, ...this.userFrankenPatches];
    this.activeFrankenPatch = structuredClone(saved);
    await this.storage.set('franken-patches', 'my-sounds-v1', this.userFrankenPatches);
    this.gamification.patchesSaved += 1;
    await this.awardXp(80, 'frankensound', 'frankensound');
    this.emitSnapshot();
    return saved;
  }

  async deleteUserFrankenPatch(id: string): Promise<void> {
    this.userFrankenPatches = this.userFrankenPatches.filter((p) => p.id !== id);
    await this.storage.set('franken-patches', 'my-sounds-v1', this.userFrankenPatches);
    this.emitSnapshot();
  }

  toggleLaunchpadFrankenFaders(enabled: boolean): void {
    this.launchpadFadersActive = enabled;
    if (enabled) {
      this.syncLaunchpadFrankenFaders();
    } else {
      this.midiRouter.restoreLaunchpadProgrammerLayout();
    }
    this.emitSnapshot();
  }

  private syncLaunchpadFrankenFaders(): void {
    const palette = [37, 45, 53, 5, 9, 13, 21, 79];
    const faders = Array.from({ length: 8 }, (_, idx) => ({
      index: idx,
      ccNumber: 21 + idx,
      colorIndex: palette[idx] ?? 37,
    }));
    this.midiRouter.enableLaunchpadFrankenFaders(faders);
  }

  private async loadUserFrankenPatches(): Promise<void> {
    const stored = await this.storage.get<FrankenPatch[]>('franken-patches', 'my-sounds-v1');
    if (Array.isArray(stored)) {
      this.userFrankenPatches = stored;
    }
  }

  private async loadLearnData(): Promise<void> {
    const songs = await this.storage.get<LearnSong[]>('learn-songs', 'imported-v1');
    if (Array.isArray(songs)) {
      this.importedSongs = songs;
    }
    const recs = await this.storage.get<Record<string, SongBestRecord>>('learn-records', 'best-v1');
    if (recs && typeof recs === 'object') {
      this.songRecords = recs;
    }
  }

  /** Subscribe directly to normalized MIDI events (used by 60 FPS Learn engine & Academy missions without React rerenders). */
  subscribeMidiEvents(listener: (event: MidiNormalizedEvent) => void): () => void {
    return this.midiRouter.onEvent(listener);
  }

  playAuxNote(midiNote: number, durationSec: number, velocity = 0.65): void {
    this.audio.playAuxNote(midiNote, durationSec, velocity);
  }

  async addImportedLearnSong(song: LearnSong): Promise<void> {
    this.importedSongs = [song, ...this.importedSongs];
    await this.storage.set('learn-songs', 'imported-v1', this.importedSongs);
    this.emitSnapshot();
  }

  async deleteImportedLearnSong(songId: string): Promise<void> {
    this.importedSongs = this.importedSongs.filter((s) => s.id !== songId);
    await this.storage.set('learn-songs', 'imported-v1', this.importedSongs);
    this.emitSnapshot();
  }

  async recordLearnResult(result: LearnSessionResult): Promise<{ isNewRecord: boolean }> {
    const prev = this.songRecords[result.songId];
    const isNewRecord =
      !prev ||
      result.accuracyPercent > prev.bestAccuracy ||
      (result.accuracyPercent === prev.bestAccuracy && result.score > prev.bestScore);

    this.songRecords[result.songId] = {
      songId: result.songId,
      bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, result.accuracyPercent),
      bestScore: Math.max(prev?.bestScore ?? 0, result.score),
      bestCombo: Math.max(prev?.bestCombo ?? 0, result.maxCombo),
      plays: (prev?.plays ?? 0) + 1,
      updatedAt: Date.now(),
    };

    await this.storage.set('learn-records', 'best-v1', this.songRecords);
    this.gamification.songsCompleted += 1;
    await this.awardXp(Math.max(50, Math.round(result.accuracyPercent * 1.4)), 'melody', 'learn');
    if (isNewRecord && result.accuracyPercent >= 70) {
      this.midiRouter.triggerLaunchpadCelebration('NEW RECORD!', { r: 0, g: 127, b: 90 });
    }
    this.emitSnapshot();
    return { isNewRecord };
  }

  async awardXp(
    amount: number,
    branch: SkillBranchId,
    dailyCategory?: 'learn' | 'frankensound' | 'play'
  ): Promise<{ leveledUp: boolean; newRank: string }> {
    const prevRank = getRankForXp(this.gamification.xp);
    let bonus = 0;

    if (dailyCategory) {
      this.gamification.dailyTasks = this.gamification.dailyTasks.map((task) => {
        if (task.category === dailyCategory && !task.completed) {
          bonus += task.xpReward;
          return { ...task, completed: true };
        }
        return task;
      });
    }

    this.gamification.xp += amount + bonus;
    this.gamification.skillPoints[branch] = Math.min(
      500,
      (this.gamification.skillPoints[branch] ?? 0) + amount
    );

    const nextRank = getRankForXp(this.gamification.xp);
    const leveledUp = nextRank.id !== prevRank.id;
    await this.persistGamification();

    if (leveledUp) {
      const text = nextRank.id === 'banger-boss' ? 'BANGER BOSS!' : 'LEVEL UP!';
      this.midiRouter.triggerLaunchpadCelebration(text, { r: 127, g: 95, b: 0 });
    }

    this.emitSnapshot();
    return { leveledUp, newRank: nextRank.name };
  }

  async completeAcademyMission(missionId: string): Promise<boolean> {
    const mission = ACADEMY_MISSIONS.find((m) => m.id === missionId);
    if (!mission) return false;
    const already = this.gamification.completedMissionIds.includes(missionId);
    if (!already) {
      this.gamification.completedMissionIds = [...this.gamification.completedMissionIds, missionId];
      await this.awardXp(mission.xpReward, mission.branch, mission.kind === 'frankensound' ? 'frankensound' : 'learn');
      this.midiRouter.triggerLaunchpadCelebration('MISSION CLEAR!', { r: 0, g: 120, b: 127 });
    }
    return !already;
  }

  async claimWeeklyBossChallenge(): Promise<boolean> {
    const boss = getCurrentWeeklyBoss();
    if (this.gamification.completedWeeklyKeys.includes(boss.weekKey)) return false;
    this.gamification.completedWeeklyKeys = [...this.gamification.completedWeeklyKeys, boss.weekKey];
    await this.awardXp(boss.xpReward, 'production', 'play');
    this.midiRouter.triggerLaunchpadCelebration('BOSS CLEARED!', { r: 127, g: 20, b: 90 });
    return true;
  }

  private async loadGamificationData(): Promise<void> {
    const saved = await this.storage.get<GamificationState>('gamification', 'progress-v1');
    if (saved && typeof saved.xp === 'number') {
      this.gamification = normalizeDailyState({
        ...createInitialGamificationState(),
        ...saved,
        skillPoints: {
          ...createInitialGamificationState().skillPoints,
          ...(saved.skillPoints ?? {}),
        },
      });
    } else {
      this.gamification = createInitialGamificationState();
    }
  }

  private async persistGamification(): Promise<void> {
    await this.storage.set('gamification', 'progress-v1', this.gamification);
  }

  selectPreset(presetId: string): void {
    this.micChromaticActive = false;
    this.audio.selectPreset(presetId);
    this.activeNotes.clear();
    this.activeNoteVelocities.clear();
    if (!this.audio.isUnlocked()) {
      // Clicking a preset card is a valid user gesture -> unlock Web Audio & decode HD samples immediately!
      void this.unlockAudio();
    }
    this.emitSnapshot();
  }

  // --- Mic Sampler & Studio 8-Track Clip Launcher ---

  async startMicRecording(): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    await this.micSampler.startRecording();
  }

  stopMicRecording(): void {
    this.micSampler.stopRecording();
  }

  async loadMicSampleFile(name: string, buffer: ArrayBuffer): Promise<boolean> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    return this.micSampler.loadFromArrayBuffer(name, buffer);
  }

  setMicTrim(start: number, end: number): void {
    this.micSampler.setTrim(start, end);
  }

  normalizeMicSample(): void {
    this.micSampler.normalize();
  }

  reverseMicSample(): void {
    this.micSampler.toggleReverse();
  }

  setMicPitch(semitones: number): void {
    this.micSampler.setPitchSemitones(semitones);
  }

  setMicFx(drive: number, reverb: number): void {
    this.micSampler.setFx(drive, reverb);
  }

  async previewMicSample(): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    this.micSampler.previewOneShot();
  }

  enableMicChromaticMode(enabled: boolean): void {
    this.micChromaticActive = enabled;
    this.emitSnapshot();
  }

  sendMicSampleToFrankenStitch(): boolean {
    const buf = this.micSampler.getProcessedBuffer();
    if (!buf) return false;
    this.audio.setFrankenCustomSample(buf);
    this.updateFrankenPatch((p) => {
      p.chassis = 'stitch';
      p.params.stitch.layerASource = 'mic-sample';
      return p;
    });
    this.audio.setPlayVoiceMode('franken');
    return true;
  }

  async toggleStudioPlay(): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    if (this.studioEngine.getState().isPlaying) {
      this.studioEngine.stop();
    } else {
      this.studioEngine.start();
    }
  }

  async triggerStudioRecordCountIn(): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    this.studioEngine.startRecordWithCountIn();
  }

  stopStudio(): void {
    this.studioEngine.stop();
  }

  setStudioBpm(bpm: number): void {
    this.studioEngine.setBpm(bpm);
  }

  setStudioLoopBars(bars: 1 | 2 | 4 | 8): void {
    this.studioEngine.setLoopBars(bars);
  }

  setStudioMetronome(enabled: boolean): void {
    this.studioEngine.setMetronome(enabled);
  }

  setStudioQuantize(mode: StudioQuantizeMode): void {
    this.studioEngine.setQuantize(mode);
  }

  setStudioProjectName(name: string): void {
    this.studioEngine.setProjectName(name);
  }

  selectStudioClipSlot(trackIdx: number, clipIdx: number): void {
    this.studioEngine.selectClipSlot(trackIdx, clipIdx);
  }

  async toggleStudioClipLaunch(trackIdx: number, clipIdx: number): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    this.studioEngine.toggleClipLaunch(trackIdx, clipIdx);
  }

  async launchStudioScene(sceneIdx: number): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    this.studioEngine.launchScene(sceneIdx);
  }

  updateStudioTrack(trackIdx: number, patch: Partial<StudioTrack>): void {
    this.studioEngine.updateTrack(trackIdx, patch);
    if (patch.instrumentId) {
      this.audio.preloadInstrumentById(patch.instrumentId);
    }
  }

  async toggleStudioPianoRollNote(
    trackIdx: number,
    clipIdx: number,
    midi: number,
    step: number,
    dur = 2
  ): Promise<void> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    this.studioEngine.togglePianoRollNote(trackIdx, clipIdx, midi, step, dur);
  }

  clearStudioClip(trackIdx: number, clipIdx: number): void {
    this.studioEngine.clearClip(trackIdx, clipIdx);
  }

  loadStudioProject(projectId: string): void {
    const found = this.savedStudioProjects.find((p) => p.id === projectId);
    if (found) {
      this.studioEngine.loadProject(found);
    }
  }

  createNewStudioProject(name: string): void {
    const proj = createEmptyProject(name.trim() || 'New Banger Session', 128);
    this.studioEngine.loadProject(proj);
  }

  async saveCurrentStudioProject(): Promise<void> {
    const current = this.studioEngine.getState().project;
    current.updatedAt = Date.now();
    const others = this.savedStudioProjects.filter((p) => p.id !== current.id);
    this.savedStudioProjects = [structuredClone(current), ...others];
    await this.storage.set('studio-projects', 'projects-v1', this.savedStudioProjects);
    await this.awardXp(90, 'production', 'play');
    this.emitSnapshot();
  }

  async deleteStudioProject(projectId: string): Promise<void> {
    this.savedStudioProjects = this.savedStudioProjects.filter((p) => p.id !== projectId);
    if (this.savedStudioProjects.length === 0) {
      this.savedStudioProjects = createDemoStudioProjects();
    }
    await this.storage.set('studio-projects', 'projects-v1', this.savedStudioProjects);
    this.emitSnapshot();
  }

  async exportStudioWav(repeats = 2): Promise<Blob> {
    const project = this.studioEngine.getState().project;
    const sampleProvider = await this.audio.prepareOfflineSampleProvider(
      project.tracks.map((tr) => tr.instrumentId)
    );
    return exportStudioProjectToWav(project, repeats, sampleProvider);
  }

  async exportStudioMp3(repeats = 2): Promise<Blob> {
    const project = this.studioEngine.getState().project;
    const sampleProvider = await this.audio.prepareOfflineSampleProvider(
      project.tracks.map((tr) => tr.instrumentId)
    );
    return exportStudioProjectToMp3(project, repeats, sampleProvider);
  }

  exportStudioMidi(repeats = 2): Blob {
    const project = this.studioEngine.getState().project;
    return exportStudioProjectToMidi(project, repeats);
  }

  exportStudioProjectJson(): Blob {
    return exportStudioProjectToJson(this.studioEngine.getState().project);
  }

  async importStudioMidiFile(fileName: string, buffer: ArrayBuffer): Promise<StudioProject> {
    const project = importMidiToStudioProject(fileName, buffer);
    this.studioEngine.loadProject(project);
    this.savedStudioProjects = [structuredClone(project), ...this.savedStudioProjects];
    await this.storage.set('studio-projects', 'projects-v1', this.savedStudioProjects);
    this.emitSnapshot();
    return project;
  }

  async importStudioProjectFile(text: string): Promise<StudioProject | null> {
    const project = parseStudioProjectJson(text);
    if (!project) return null;
    this.studioEngine.loadProject(project);
    this.savedStudioProjects = [structuredClone(project), ...this.savedStudioProjects];
    await this.storage.set('studio-projects', 'projects-v1', this.savedStudioProjects);
    this.emitSnapshot();
    return project;
  }

  async importUserAudioToSoundBank(
    fileName: string,
    buffer: ArrayBuffer
  ): Promise<{ id: string; name: string } | null> {
    const res = await this.audio.importUserAudioSample(fileName, buffer);
    if (res) {
      this.emitSnapshot();
    }
    return res;
  }

  exportCurrentFrankenJson(): Blob {
    return exportFrankenPatchToJson(this.activeFrankenPatch);
  }

  exportCurrentFrankenMidi(): Blob {
    return exportFrankenPatchToMidi(this.activeFrankenPatch);
  }

  async exportCurrentFrankenWav(mode: 'note' | 'riff' = 'riff'): Promise<Blob> {
    return exportFrankenPatchToWav(this.activeFrankenPatch, mode);
  }

  async exportCurrentFrankenMp3(mode: 'note' | 'riff' = 'riff'): Promise<Blob> {
    return exportFrankenPatchToMp3(this.activeFrankenPatch, mode);
  }

  importFrankenPatchText(text: string): FrankenPatch | null {
    const patch = importFrankenPatchFromText(text);
    if (!patch) return null;
    this.loadFrankenPatch(patch, true);
    return patch;
  }

  async importAudioSampleIntoFrankenStitch(fileName: string, buffer: ArrayBuffer): Promise<boolean> {
    const ok = await this.loadMicSampleFile(fileName, buffer);
    if (!ok) return false;
    return this.sendMicSampleToFrankenStitch();
  }

  async exportStudioStemsZip(repeats = 2): Promise<Blob> {
    const project = this.studioEngine.getState().project;
    const sampleProvider = await this.audio.prepareOfflineSampleProvider(
      project.tracks.map((tr) => tr.instrumentId)
    );
    return exportStudioStemsZip(project, repeats, sampleProvider);
  }

  setStudioTrackCount(count: 8 | 16): void {
    if (count === 16 && !this.featureGate.isAllowed('pro.studio_unlimited_tracks')) return;
    this.studioEngine.setTrackCount(count);
  }

  setStudioLaunchpadBank(bank: 'A' | 'B'): void {
    this.studioEngine.setLaunchpadBank(bank);
  }

  isFeatureAllowed(feature: FeatureKey): boolean {
    return this.featureGate.isAllowed(feature);
  }

  setDevLicenseSimulation(unlockAll: boolean): void {
    this.featureGate.setDevUnlockOverride(unlockAll);
    this.emitSnapshot();
  }

  activateOfflineProKey(rawKey: string): boolean {
    const ok = this.featureGate.activateOfflineKey(rawKey);
    if (ok) {
      this.midiRouter.triggerLaunchpadCelebration('BBS PRO!', { r: 127, g: 100, b: 0 });
    }
    this.emitSnapshot();
    return ok;
  }

  exportMyBbsPack(packName: string, author: string): Blob {
    return createBbsPackBlob(packName, author, this.userFrankenPatches, this.importedSongs);
  }

  async importBbsPackJson(text: string): Promise<{ importedPatches: number; importedSongs: number } | null> {
    const parsed = parseBbsPackJson(text);
    if (!parsed) return null;
    if (parsed.frankenPatches.length > 0) {
      this.userFrankenPatches = [...parsed.frankenPatches, ...this.userFrankenPatches];
      await this.storage.set('franken-patches', 'my-sounds-v1', this.userFrankenPatches);
    }
    if (parsed.songs.length > 0) {
      this.importedSongs = [...parsed.songs, ...this.importedSongs];
      await this.storage.set('learn-songs', 'imported-v1', this.importedSongs);
    }
    this.emitSnapshot();
    return {
      importedPatches: parsed.frankenPatches.length,
      importedSongs: parsed.songs.length,
    };
  }

  getMasterAudioStream(): MediaStream | null {
    return this.audio.getMasterAudioStream();
  }

  private async loadStudioProjects(): Promise<void> {
    const stored = await this.storage.get<StudioProject[]>('studio-projects', 'projects-v1');
    if (Array.isArray(stored) && stored.length > 0) {
      this.savedStudioProjects = stored;
      this.studioEngine.loadProject(stored[0]!);
    }
  }

  async installSoundHubPack(packId: string): Promise<boolean> {
    const pack = SOUND_HUB_CATALOG.find((p) => p.id === packId);
    if (!pack || this.installedPackIds.includes(packId)) return false;

    for (const preset of pack.presets) {
      this.audio.presets.register(preset);
    }
    this.installedPackIds = [...this.installedPackIds, packId];
    await this.storage.set('soundhub-packs', 'installed-v1', this.installedPackIds);
    await this.awardXp(60, 'production', 'play');
    this.emitSnapshot();
    return true;
  }

  async scanHostPlugins(): Promise<NativeScannedPluginInfo[]> {
    this.scannedPlugins = await this.pluginHost.scanPlugins();
    this.emitSnapshot();
    return this.scannedPlugins;
  }

  async addPluginScanFolder(folderPath: string): Promise<void> {
    await this.pluginHost.addCustomFolder(folderPath);
    this.scannedPlugins = await this.pluginHost.scanPlugins();
    this.emitSnapshot();
  }

  registerExternalWam2(name: string, uri: string): PluginDescriptor {
    const desc = this.pluginHost.registerExternalWam2Url(name, uri);
    void this.scanHostPlugins();
    return desc;
  }

  async loadHostPlugin(descriptorId: string): Promise<boolean> {
    if (!this.audio.isUnlocked()) await this.unlockAudio();
    try {
      const handle = await this.pluginHost.loadPlugin(descriptorId);
      const params = await handle.getParameters();
      this.activeInsertPlugins = [
        ...this.activeInsertPlugins.filter((s) => s.descriptorId !== descriptorId),
        {
          instanceId: handle.instanceId,
          descriptorId,
          name: handle.descriptor.name,
          format: handle.descriptor.format,
          bypassed: false,
          params,
        },
      ];
      this.audio.applyWam2InsertParams(descriptorId, params, false);
      this.emitSnapshot();
      return true;
    } catch {
      return false;
    }
  }

  async unloadHostPlugin(instanceId: string): Promise<void> {
    await this.pluginHost.unloadPlugin(instanceId);
    this.activeInsertPlugins = this.activeInsertPlugins.filter((s) => s.instanceId !== instanceId);
    this.emitSnapshot();
  }

  async setHostPluginParam(instanceId: string, paramId: string, value: number): Promise<void> {
    const inst = this.pluginHost.getLoadedInstances().find((h) => h.instanceId === instanceId);
    if (inst) {
      await inst.setParameter(paramId, value);
    }
  }

  async setHostPluginBypass(instanceId: string, bypassed: boolean): Promise<void> {
    const inst = this.pluginHost.getLoadedInstances().find((h) => h.instanceId === instanceId);
    if (inst) {
      await inst.setBypass(bypassed);
    }
  }

  async restoreAutosaveDraft(): Promise<void> {
    if (!this.autosaveDraft) return;
    this.studioEngine.loadProject(this.autosaveDraft.project);
    this.activeFrankenPatch = structuredClone(this.autosaveDraft.frankenPatch);
    this.audio.applyFrankenPatch(this.activeFrankenPatch);
    this.autosaveDraft = null;
    await this.storage.remove('autosave', 'draft-v1');
    this.emitSnapshot();
  }

  async dismissAutosaveDraft(): Promise<void> {
    this.autosaveDraft = null;
    await this.storage.remove('autosave', 'draft-v1');
    this.emitSnapshot();
  }

  private async loadAppSettings(): Promise<void> {
    const stored = await this.storage.get<unknown>('settings', 'app-settings-v1');
    this.settings = sanitizeAppSettings(stored);
    this.applySettingsToCore();
  }

  private applySettingsToCore(): void {
    this.audio.setConcertPitchHz(this.settings.concertPitchHz);
    this.micSampler.setPreferredInputDeviceId(this.settings.audioInputDeviceId || null);
    this.midiRouter.setVelocityCurve(this.settings.velocityCurve);
    this.midiRouter.setGlobalTranspose(this.settings.globalTranspose);
    this.midiRouter.setDisabledDeviceIds(this.settings.disabledMidiDeviceIds);
    if (this.audio.isUnlocked() && this.settings.audioOutputDeviceId) {
      void this.audio.setAudioOutputDevice(this.settings.audioOutputDeviceId);
    }
  }

  async updateAppSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    this.settings = sanitizeAppSettings({ ...this.settings, ...patch });
    this.applySettingsToCore();
    if (patch.audioOutputDeviceId !== undefined) {
      await this.audio.setAudioOutputDevice(this.settings.audioOutputDeviceId);
    }
    await this.storage.set('settings', 'app-settings-v1', this.settings);
    this.emitSnapshot();
    return structuredClone(this.settings);
  }

  async resetAppSettings(): Promise<AppSettings> {
    this.settings = structuredClone(DEFAULT_APP_SETTINGS);
    this.applySettingsToCore();
    await this.audio.setAudioOutputDevice('');
    await this.storage.set('settings', 'app-settings-v1', this.settings);
    this.emitSnapshot();
    return structuredClone(this.settings);
  }

  async enumerateAudioDevices(): Promise<{
    outputs: MediaAudioDeviceOption[];
    inputs: MediaAudioDeviceOption[];
    sinkIdSupported: boolean;
  }> {
    const { outputs, inputs } = await enumerateMediaAudioDevices();
    return {
      outputs,
      inputs,
      sinkIdSupported: this.audio.isAudioOutputSelectionSupported(),
    };
  }

  async setMidiDeviceEnabled(deviceId: string, enabled: boolean): Promise<void> {
    this.midiRouter.setDeviceEnabled(deviceId, enabled);
    const disabled = this.midiRouter.getDisabledDeviceIds();
    this.settings = { ...this.settings, disabledMidiDeviceIds: disabled };
    await this.storage.set('settings', 'app-settings-v1', this.settings);
    this.emitSnapshot();
  }

  async rescanMidiDevices(): Promise<void> {
    await this.midiRouter.rescanAdapters();
    this.emitSnapshot();
  }

  clearAllMidiLearnMappings(): void {
    this.midiRouter.clearAllMidiLearnMappings();
    this.emitSnapshot();
  }

  testLaunchpadRgb(): boolean {
    return this.midiRouter.triggerLaunchpadCelebration('BBS TEST!', { r: 0, g: 120, b: 127 });
  }

  resetLaunchpadLiveMode(): boolean {
    return this.midiRouter.resetLaunchpadLiveMode();
  }

  panicSilenceAll(): void {
    this.activeNotes.clear();
    this.activeNoteVelocities.clear();
    this.oneFingerHeldMap.clear();
    this.sustainDown = false;
    this.studioEngine.stop();
    this.audio.panicSilenceAll();
    this.emitSnapshot();
  }

  async playAudioTestTone(): Promise<void> {
    if (!this.audio.isUnlocked()) {
      await this.unlockAudio();
    }
    await this.audio.playAudioTestTone();
  }

  exportFullBackupJson(): Blob {
    const payload = {
      format: 'bbs-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: this.settings,
      userFrankenPatches: this.userFrankenPatches,
      savedStudioProjects: this.savedStudioProjects,
      gamification: this.gamification,
    };
    return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  }

  async importFullBackupJson(text: string): Promise<boolean> {
    try {
      const raw = JSON.parse(text) as Record<string, unknown>;
      if (!raw || raw.format !== 'bbs-backup') return false;
      if (raw.settings) {
        await this.updateAppSettings(sanitizeAppSettings(raw.settings));
      }
      if (Array.isArray(raw.userFrankenPatches)) {
        this.userFrankenPatches = raw.userFrankenPatches as FrankenPatch[];
        await this.storage.set('franken-patches', 'my-sounds-v1', this.userFrankenPatches);
      }
      if (Array.isArray(raw.savedStudioProjects) && raw.savedStudioProjects.length > 0) {
        this.savedStudioProjects = raw.savedStudioProjects as StudioProject[];
        await this.storage.set('studio-projects', 'projects-v1', this.savedStudioProjects);
      }
      this.emitSnapshot();
      return true;
    } catch {
      return false;
    }
  }

  async clearWebPwaCache(): Promise<number> {
    let cleared = 0;
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      for (const k of keys) {
        if (await window.caches.delete(k)) cleared += 1;
      }
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    return cleared;
  }

  private async loadAutosaveDraft(): Promise<void> {
    const draft = await this.storage.get<{
      project: StudioProject;
      frankenPatch: FrankenPatch;
      savedAt: number;
    }>('autosave', 'draft-v1');
    if (draft && draft.project && draft.frankenPatch) {
      this.autosaveDraft = draft;
    }
  }

  private async loadInstalledSoundPacks(): Promise<void> {
    const stored = await this.storage.get<string[]>('soundhub-packs', 'installed-v1');
    if (!Array.isArray(stored)) return;
    this.installedPackIds = stored;
    for (const packId of stored) {
      const pack = SOUND_HUB_CATALOG.find((p) => p.id === packId);
      if (pack) {
        for (const preset of pack.presets) {
          this.audio.presets.register(preset);
        }
      }
    }
  }

  setMasterVolume(volume01: number): void {
    this.audio.setMasterVolume(volume01);
    this.emitSnapshot();
  }

  // --- Virtual / UI Note & Controller Triggers (routed through VirtualMidiAdapter so MIDI Monitor sees them!) ---

  async uiNoteOn(note: number, velocity = 104): Promise<void> {
    if (!this.audio.isUnlocked()) {
      await this.unlockAudio();
    }
    this.virtualMidi.triggerNoteOn(note, velocity);
  }

  uiNoteOff(note: number): void {
    this.virtualMidi.triggerNoteOff(note);
  }

  async uiPadTrigger(row: number, col: number, pressed: boolean): Promise<void> {
    if (pressed && !this.audio.isUnlocked()) {
      await this.unlockAudio();
    }
    this.virtualMidi.triggerPad(row, col, pressed);
  }

  uiSetPitchBend(value: number): void {
    this.virtualMidi.triggerPitchBend(value);
  }

  uiSetModWheel(value01: number): void {
    this.virtualMidi.triggerCC(1, value01);
  }

  uiSendTestCC(controller: number, value01: number): void {
    this.virtualMidi.triggerCC(controller, value01);
  }

  // --- FX Rack & MIDI Learn ---

  setFxEnabled(id: FxModuleId, enabled: boolean): void {
    this.audio.setFxEnabled(id, enabled);
    this.emitSnapshot();
  }

  setFxAmount(id: FxModuleId, amount: number): void {
    this.audio.setFxAmount(id, amount);
    this.emitSnapshot();
  }

  setFxSecondary(id: FxModuleId, secondary: number): void {
    this.audio.setFxSecondary(id, secondary);
    this.emitSnapshot();
  }

  startMidiLearn(targetId: string, label: string): void {
    if (this.midiRouter.getLearningTargetId() === targetId) {
      this.midiRouter.cancelMidiLearn();
    } else {
      this.midiRouter.startMidiLearn(targetId, label);
    }
  }

  cancelMidiLearn(): void {
    this.midiRouter.cancelMidiLearn();
  }

  clearMidiLearnMapping(targetId: string): void {
    this.midiRouter.clearMidiLearnMapping(targetId);
  }

  clearMidiLog(): void {
    this.midiRouter.clearLog();
  }

  // --- Jam Companion ---

  setJamLoop(loopId: string): void {
    const res = this.audio.setJamLoop(loopId);
    this.jamLoopIdCache = res.loopId;
    this.jamBpmCache = res.bpm;
    this.emitSnapshot();
  }

  setJamBpm(bpm: number): void {
    this.jamBpmCache = this.audio.setJamBpm(bpm);
    this.emitSnapshot();
  }

  async toggleJam(): Promise<void> {
    if (!this.audio.isUnlocked()) {
      await this.unlockAudio();
    }
    await this.audio.toggleJam();
    this.emitSnapshot();
  }

  stopJam(): void {
    this.audio.stopJam();
    this.emitSnapshot();
  }

  async loadSoundFont(fileName: string, buffer: ArrayBuffer): Promise<SoundFontMetadata> {
    const meta = await this.audio.loadSoundFont(fileName, buffer);
    this.emitSnapshot();
    return meta;
  }

  updateWelcomeBanner(bannerText: string): void {
    this.midiRouter.setWelcomeBannerText(bannerText);
    this.midiRouter.scrollLaunchpadText(bannerText);
  }

  async dispose(): Promise<void> {
    if (this.sessionTimer) {
      clearInterval(this.sessionTimer);
      this.sessionTimer = null;
    }
    if (this.autosaveTimer) {
      clearInterval(this.autosaveTimer);
      this.autosaveTimer = null;
    }
    for (const fn of this.cleanupFns) fn();
    this.cleanupFns = [];
    this.studioEngine.dispose();
    this.micSampler.dispose();
    await this.midiRouter.dispose();
    this.audio.dispose();
    this.initialized = false;
  }

  private handleMidiEvent(event: MidiNormalizedEvent): void {
    switch (event.type) {
      case 'noteOn': {
        // If user is learning a drum pad mapping from any MIDI keyboard/pad controller, bind it now!
        if (this.learningDrumPadKind) {
          this.drumPadMidiNotes[this.learningDrumPadKind] = event.note;
          this.learningDrumPadKind = null;
          this.syncLaunchpadPlayDrumPads();
          this.emitSnapshot();
          break;
        }

        const expanded = this.expandNoteForOneFingerMode(event.note);
        this.oneFingerHeldMap.set(event.note, expanded);
        for (const n of expanded) {
          this.activeNotes.add(n);
          this.activeNoteVelocities.set(n, event.velocity);
        }

        const triggerExpanded = () => {
          for (const n of expanded) {
            if (this.micChromaticActive && this.micSampler.getState().hasSample) {
              this.micSampler.playChromaticNote(n, event.velocity);
            } else {
              this.audio.noteOn(n, event.velocity);
            }
          }
        };

        if (this.audio.isUnlocked()) {
          triggerExpanded();
        } else {
          void this.unlockAudio().then((ok) => {
            if (ok) triggerExpanded();
          });
        }
        this.studioEngine.recordIncomingMidiNote(event.deviceId, event.note, event.velocity);
        this.emitSnapshot();
        break;
      }
      case 'noteOff': {
        const expanded = this.oneFingerHeldMap.get(event.note) ?? [event.note];
        this.oneFingerHeldMap.delete(event.note);
        for (const n of expanded) {
          this.activeNotes.delete(n);
          this.activeNoteVelocities.delete(n);
          if (this.micChromaticActive && this.micSampler.getState().hasSample) {
            this.micSampler.releaseChromaticNote(n);
          } else {
            this.audio.noteOff(n);
          }
        }
        this.emitSnapshot();
        break;
      }
      case 'pad': {
        // Allow MIDI Learn binding of any hardware pad to one of the 8 studio drum pads
        if (event.pressed && this.learningDrumPadKind) {
          this.drumPadMidiNotes[this.learningDrumPadKind] = event.note;
          this.learningDrumPadKind = null;
          this.syncLaunchpadPlayDrumPads();
          this.emitSnapshot();
          break;
        }

        // Check if this hardware pad is mapped 1:1 to one of the 8 clean studio drum pads
        const matchedDrumKind = (Object.keys(this.drumPadMidiNotes) as DrumPadKind[]).find(
          (k) => this.drumPadMidiNotes[k] === event.note
        );
        if (matchedDrumKind) {
          if (event.pressed) {
            const playHit = () => this.audio.triggerDrumPadKind(matchedDrumKind, event.velocity || 0.9);
            if (this.audio.isUnlocked()) playHit();
            else void this.unlockAudio().then((ok) => ok && playHit());
            this.drumPadSeq += 1;
            this.lastTriggeredDrumPad = { kind: matchedDrumKind, seq: this.drumPadSeq };
            this.midiRouter.setLaunchpadPadRgb(event.note, { r: 127, g: 127, b: 127 });
          } else {
            this.syncLaunchpadPlayDrumPads();
          }
          this.emitSnapshot();
          break;
        }

        // Row 2 of Launchpad (row === 1, cols 0..7) triggers the first 8 clean One-Shot FX!
        if (event.row === 1 && event.col >= 0 && event.col < 8) {
          const fx = ONE_SHOT_FX_BANK[event.col];
          if (fx && event.pressed) {
            const playFx = () => this.audio.triggerOneShotFx(fx.id);
            if (this.audio.isUnlocked()) playFx();
            else void this.unlockAudio().then((ok) => ok && playFx());
            this.midiRouter.setLaunchpadPadRgb(event.note, { r: 120, g: 30, b: 127 });
          } else if (!event.pressed) {
            this.midiRouter.setLaunchpadPadRgb(event.note, { r: 18, g: 12, b: 36 });
          }
          this.emitSnapshot();
          break;
        }

        // Remaining rows: chromatic/drum trigger fallback
        const mappedNote = 36 + event.row * 8 + event.col;
        if (event.pressed) {
          this.activeNotes.add(mappedNote);
          this.activeNoteVelocities.set(mappedNote, event.velocity || 0.85);
          if (this.audio.isUnlocked()) {
            this.audio.noteOn(mappedNote, event.velocity || 0.85);
          }
          this.midiRouter.setLaunchpadPadRgb(event.note, { r: 0, g: 120, b: 127 });
        } else {
          this.activeNotes.delete(mappedNote);
          this.activeNoteVelocities.delete(mappedNote);
          this.audio.noteOff(mappedNote);
          this.midiRouter.setLaunchpadPadRgb(event.note, { r: 0, g: 0, b: 0 });
        }
        this.emitSnapshot();
        break;
      }
      case 'pitchBend': {
        this.pitchBend = event.value;
        this.audio.setPitchBend(event.value);
        this.emitSnapshot();
        break;
      }
      case 'cc': {
        if (event.semantic === 'modWheel') {
          this.modWheel = event.value;
          this.audio.setModWheel(event.value);
          this.emitSnapshot();
        } else if (event.semantic === 'volume') {
          this.audio.setMasterVolume(event.value);
          this.emitSnapshot();
        } else if (event.semantic === 'sustain') {
          this.sustainDown = event.rawValue >= 64;
          this.audio.setSustain(this.sustainDown);
          this.emitSnapshot();
        } else if (event.semantic === 'encoder' && !this.midiRouter.getLearningTargetId()) {
          if (this.audio.getPlayVoiceMode() === 'franken') {
            const cur = this.activeFrankenPatch.params.common.filterCutoff;
            const nextVal = event.delta !== undefined ? cur + event.delta * 0.03 : event.value;
            this.setFrankenKnob('common.filterCutoff', nextVal, false);
          } else {
            // Default unmapped SMK-25 MINI 360° encoder smoothly sweeps the Filter cutoff
            if (event.delta !== undefined) {
              this.audio.nudgeFxAmount('filter', event.delta);
            } else {
              this.audio.setFxAmount('filter', event.value);
            }
            this.emitSnapshot();
          }
        } else if (
          this.launchpadFadersActive &&
          event.controller >= 21 &&
          event.controller <= 28 &&
          !this.midiRouter.getLearningTargetId()
        ) {
          const targets = CHASSIS_FADER_TARGETS[this.activeFrankenPatch.chassis];
          const path = targets[event.controller - 21];
          if (path) {
            this.setFrankenKnob(path, event.value, false);
          }
        }
        break;
      }
      case 'transport': {
        if (!event.pressed) return;
        if (event.command === 'play') {
          void this.toggleJam();
        } else if (event.command === 'stop') {
          this.stopJam();
        } else if (event.command === 'nav-right' || event.command === 'nav-down') {
          this.cyclePreset(1);
        } else if (event.command === 'nav-left' || event.command === 'nav-up') {
          this.cyclePreset(-1);
        }
        break;
      }
      case 'programChange': {
        const presets = this.audio.getPresets();
        const preset = presets[event.program % Math.max(1, presets.length)];
        if (preset) {
          this.selectPreset(preset.id);
        }
        break;
      }
      case 'sysex':
        break;
    }
  }

  private expandNoteForOneFingerMode(root: number): number[] {
    if (this.oneFingerMode === 'power') {
      return [root, root + 7, root + 12].filter((n) => n <= 127);
    }
    if (this.oneFingerMode === 'minor') {
      return [root, root + 3, root + 7].filter((n) => n <= 127);
    }
    if (this.oneFingerMode === 'major') {
      return [root, root + 4, root + 7].filter((n) => n <= 127);
    }
    return [root];
  }

  private cyclePreset(direction: 1 | -1): void {
    const presets = this.audio.getPresets();
    if (presets.length === 0) return;
    const currentIdx = presets.findIndex((p) => p.id === this.audio.getActivePreset().id);
    const nextIdx = (currentIdx + direction + presets.length) % presets.length;
    const next = presets[nextIdx];
    if (next) {
      this.selectPreset(next.id);
    }
  }

  private emitSnapshot(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }
}

let runtimeSingleton: StudioRuntime | null = null;

export function getStudioRuntime(): StudioRuntime {
  if (!runtimeSingleton) {
    runtimeSingleton = new StudioRuntime();
  }
  return runtimeSingleton;
}
