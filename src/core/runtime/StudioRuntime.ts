import { AudioEngine } from '../audio/AudioEngine';
import type {
  AudioPresetDefinition,
  FxModuleId,
  FxRackState,
  JamLoopDefinition,
  SoundFontMetadata,
} from '../audio/types';
import { FeatureGate } from '../licensing/FeatureGate';
import { MultiMidiRouter } from '../midi/MultiMidiRouter';
import { VirtualMidiAdapter } from '../midi/VirtualMidiAdapter';
import { WebMidiAdapter } from '../midi/WebMidiAdapter';
import type {
  MidiDeviceInfo,
  MidiLearnMapping,
  MidiLogEntry,
  MidiNormalizedEvent,
} from '../midi/types';
import { StubPluginHostAdapter, type PluginHostAdapter } from '../plugins/PluginHostAdapter';
import { createStorageAdapter, type StorageAdapter } from '../storage/StorageAdapter';

export interface StudioRuntimeSnapshot {
  audioUnlocked: boolean;
  webMidiSupported: boolean;
  virtualMidiEnabled: boolean;
  virtualOctave: number;
  activePresetId: string;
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
  readonly virtualMidi: VirtualMidiAdapter;
  readonly storage: StorageAdapter;
  readonly featureGate: FeatureGate;
  readonly pluginHost: PluginHostAdapter;

  private initialized = false;
  private activeNotes = new Set<number>();
  private activeNoteVelocities = new Map<number, number>();
  private pitchBend = 0;
  private modWheel = 0;
  private sustainDown = false;
  private jamStep = 0;
  private listeners = new Set<(snapshot: StudioRuntimeSnapshot) => void>();
  private cleanupFns: Array<() => void> = [];

  constructor() {
    this.audio = new AudioEngine();
    this.midiRouter = new MultiMidiRouter();
    this.webMidi = new WebMidiAdapter();
    this.virtualMidi = new VirtualMidiAdapter();
    this.storage = createStorageAdapter();
    this.featureGate = new FeatureGate();
    this.pluginHost = new StubPluginHostAdapter();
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
        }
      })
    );

    await this.midiRouter.registerAdapter(this.webMidi);
    await this.midiRouter.registerAdapter(this.virtualMidi);

    // Enable Virtual MIDI automatically if no physical hardware MIDI input is connected
    if (this.webMidi.getInputs().length === 0) {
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
      webMidiSupported: this.webMidi.isSupported(),
      virtualMidiEnabled: this.virtualMidi.isEnabled(),
      virtualOctave: this.virtualMidi.getBaseOctave(),
      activePresetId: this.audio.getActivePreset().id,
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
    };
  }

  private jamLoopIdCache: string | null = null;
  private jamBpmCache: number | null = null;
  private jamStepBound = false;

  async unlockAudio(): Promise<boolean> {
    const ok = await this.audio.unlock();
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

  selectPreset(presetId: string): void {
    this.audio.selectPreset(presetId);
    this.activeNotes.clear();
    this.activeNoteVelocities.clear();
    this.emitSnapshot();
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
    for (const fn of this.cleanupFns) fn();
    this.cleanupFns = [];
    await this.midiRouter.dispose();
    this.audio.dispose();
    this.initialized = false;
  }

  private handleMidiEvent(event: MidiNormalizedEvent): void {
    switch (event.type) {
      case 'noteOn': {
        this.activeNotes.add(event.note);
        this.activeNoteVelocities.set(event.note, event.velocity);
        if (this.audio.isUnlocked()) {
          this.audio.noteOn(event.note, event.velocity);
        }
        this.emitSnapshot();
        break;
      }
      case 'noteOff': {
        this.activeNotes.delete(event.note);
        this.activeNoteVelocities.delete(event.note);
        this.audio.noteOff(event.note);
        this.emitSnapshot();
        break;
      }
      case 'pad': {
        // Map 8x8 pads to chromatic/drum notes starting at C2 (36) for immediate playability
        const mappedNote = 36 + event.row * 8 + event.col;
        if (event.pressed) {
          this.activeNotes.add(mappedNote);
          this.activeNoteVelocities.set(mappedNote, event.velocity || 0.85);
          if (this.audio.isUnlocked()) {
            this.audio.noteOn(mappedNote, event.velocity || 0.85);
          }
          // Echo visual feedback to physical Launchpad Mini [MK3]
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
          // Default unmapped SMK-25 MINI 360° encoder smoothly sweeps the Filter cutoff
          if (event.delta !== undefined) {
            this.audio.nudgeFxAmount('filter', event.delta);
          } else {
            this.audio.setFxAmount('filter', event.value);
          }
          this.emitSnapshot();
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
