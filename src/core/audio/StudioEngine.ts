import * as Tone from 'tone';
import type { MultiMidiRouter } from '../midi/MultiMidiRouter';
import { padGridToLaunchpadNote } from '../midi/profiles/launchpadMiniMk3';
import type { MicSampler } from './MicSampler';

export type StudioQuantizeMode = 'off' | '1/8' | '1/16';

export interface StudioClipNote {
  id: string;
  midi: number;
  startStep: number; // 0 .. (lengthBars*16 - 1)
  durationSteps: number; // >= 1
  velocity: number; // 0..1
}

export interface StudioClip {
  id: string;
  name: string;
  lengthBars: 1 | 2 | 4 | 8;
  notes: StudioClipNote[];
}

export interface StudioTrack {
  id: string;
  index: number; // 0..7
  nameKey: string;
  instrumentId: string; // presetId | 'franken-active' | 'mic-sampler'
  volume: number; // 0..1
  muted: boolean;
  solo: boolean;
  colorHex: string;
  launchpadColor: number; // Novation palette index
  midiDeviceId: string; // 'all' or specific deviceId for Multi-MIDI
  insertPluginId?: string | null; // Optional WAM2 / VST3 insert slot
  activeClipIndex: number | null; // 0..3 or null
  clips: [StudioClip, StudioClip, StudioClip, StudioClip];
}

export interface StudioProject {
  id: string;
  name: string;
  bpm: number;
  loopBars: 1 | 2 | 4 | 8;
  metronomeEnabled: boolean;
  quantize: StudioQuantizeMode;
  tracks: StudioTrack[];
  updatedAt: number;
}

export interface StudioEngineState {
  project: StudioProject;
  isPlaying: boolean;
  isRecording: boolean;
  countInBeat: number; // 0 = off, 1..4 = count-in
  currentStep: number;
  selectedTrackIndex: number;
  selectedClipIndex: number;
  launchpadBank: 'A' | 'B';
}

const TRACK_DEFAULTS: ReadonlyArray<{
  nameKey: string;
  instrumentId: string;
  colorHex: string;
  launchpadColor: number;
}> = [
  { nameKey: 'studio.tracks.drums', instrumentId: 'classic-metal-kit', colorHex: '#ef4444', launchpadColor: 5 },
  { nameKey: 'studio.tracks.bass', instrumentId: 'galloping-metal-bass', colorHex: '#f97316', launchpadColor: 9 },
  { nameKey: 'studio.tracks.piano', instrumentId: 'voxel-felt-piano', colorHex: '#38bdf8', launchpadColor: 37 },
  { nameKey: 'studio.tracks.guitar', instrumentId: 'drop-d-numetal-chug', colorHex: '#facc15', launchpadColor: 13 },
  { nameKey: 'studio.tracks.franken', instrumentId: 'franken-active', colorHex: '#e879f9', launchpadColor: 53 },
  { nameKey: 'studio.tracks.synth2', instrumentId: 'determination-square', colorHex: '#4ade80', launchpadColor: 21 },
  { nameKey: 'studio.tracks.sampler', instrumentId: 'mic-sampler', colorHex: '#22d3ee', launchpadColor: 41 },
  { nameKey: 'studio.tracks.fx', instrumentId: 'haunted-music-box', colorHex: '#a855f7', launchpadColor: 49 },
];

function createEmptyClips(
  trackIdx: number,
  lengthBars: 1 | 2 | 4 | 8
): [StudioClip, StudioClip, StudioClip, StudioClip] {
  const mk = (sceneIdx: number): StudioClip => ({
    id: `t${trackIdx}-c${sceneIdx}`,
    name: `Clip ${sceneIdx + 1}`,
    lengthBars,
    notes: [],
  });
  return [mk(0), mk(1), mk(2), mk(3)];
}

export function createEmptyProject(name = 'New Banger Session', bpm = 128): StudioProject {
  const tracks: StudioTrack[] = TRACK_DEFAULTS.map((def, idx) => ({
    id: `track-${idx}`,
    index: idx,
    nameKey: def.nameKey,
    instrumentId: def.instrumentId,
    volume: 0.8,
    muted: false,
    solo: false,
    colorHex: def.colorHex,
    launchpadColor: def.launchpadColor,
    midiDeviceId: 'all',
    activeClipIndex: null,
    clips: createEmptyClips(idx, 2),
  }));

  return {
    id: `proj-${Date.now().toString(36)}`,
    name,
    bpm,
    loopBars: 2,
    metronomeEnabled: false,
    quantize: '1/16',
    tracks,
    updatedAt: Date.now(),
  };
}

function makeNote(midi: number, startStep: number, durationSteps = 2, velocity = 0.85): StudioClipNote {
  return {
    id: `sn-${midi}-${startStep}-${Math.random().toString(36).slice(2, 6)}`,
    midi,
    startStep,
    durationSteps,
    velocity,
  };
}

/** 2 ready-to-play demo projects so Studio grooves on 1 click immediately. */
export function createDemoStudioProjects(): StudioProject[] {
  // Demo 1: Pixel Boss Jam (150 BPM)
  const pixel = createEmptyProject('Pixel Boss Jam', 150);
  pixel.id = 'demo-pixel-boss';
  pixel.loopBars = 2;
  // Track 0: Drums
  pixel.tracks[0]!.activeClipIndex = 0;
  pixel.tracks[0]!.clips[0].notes = [
    makeNote(36, 0, 1), makeNote(42, 2, 1), makeNote(38, 4, 1), makeNote(36, 6, 1),
    makeNote(36, 8, 1), makeNote(42, 10, 1), makeNote(38, 12, 1), makeNote(42, 14, 1),
    makeNote(36, 16, 1), makeNote(42, 18, 1), makeNote(38, 20, 1), makeNote(36, 22, 1),
    makeNote(36, 24, 1), makeNote(36, 26, 1), makeNote(38, 28, 1), makeNote(38, 30, 1),
  ];
  // Track 1: Bass (D minor)
  pixel.tracks[1]!.activeClipIndex = 0;
  pixel.tracks[1]!.clips[0].notes = [
    makeNote(38, 0, 2), makeNote(50, 2, 2), makeNote(38, 4, 2), makeNote(45, 6, 2),
    makeNote(38, 8, 2), makeNote(50, 10, 2), makeNote(41, 12, 2), makeNote(45, 14, 2),
    makeNote(34, 16, 2), makeNote(46, 18, 2), makeNote(34, 20, 2), makeNote(41, 22, 2),
    makeNote(36, 24, 2), makeNote(48, 26, 2), makeNote(43, 28, 2), makeNote(40, 30, 2),
  ];
  // Track 5: 8-bit Lead
  pixel.tracks[5]!.activeClipIndex = 0;
  pixel.tracks[5]!.clips[0].notes = [
    makeNote(62, 0, 2), makeNote(65, 2, 2), makeNote(69, 4, 4), makeNote(67, 8, 2),
    makeNote(65, 10, 2), makeNote(64, 12, 4), makeNote(62, 16, 2), makeNote(69, 18, 2),
    makeNote(74, 20, 4), makeNote(72, 24, 2), makeNote(69, 26, 2), makeNote(67, 28, 4),
  ];

  // Demo 2: Nu-Metal Riff Starter (110 BPM)
  const numetal = createEmptyProject('Nu-Metal Riff Starter', 110);
  numetal.id = 'demo-numetal-riff';
  numetal.loopBars = 2;
  numetal.tracks[0]!.activeClipIndex = 0;
  numetal.tracks[0]!.clips[0].notes = [
    makeNote(36, 0, 1), makeNote(36, 3, 1), makeNote(38, 4, 1), makeNote(36, 6, 1),
    makeNote(36, 8, 1), makeNote(38, 12, 1), makeNote(42, 14, 1),
    makeNote(36, 16, 1), makeNote(36, 19, 1), makeNote(38, 20, 1), makeNote(36, 22, 1),
    makeNote(36, 24, 1), makeNote(38, 28, 1), makeNote(36, 30, 1),
  ];
  numetal.tracks[3]!.activeClipIndex = 0;
  numetal.tracks[3]!.clips[0].notes = [
    makeNote(38, 0, 2), makeNote(45, 0, 2), makeNote(38, 3, 2), makeNote(45, 3, 2),
    makeNote(41, 6, 2), makeNote(48, 6, 2), makeNote(38, 8, 2), makeNote(39, 10, 2),
    makeNote(38, 16, 2), makeNote(45, 16, 2), makeNote(38, 19, 2), makeNote(41, 22, 2),
    makeNote(36, 24, 4), makeNote(43, 24, 4), makeNote(39, 28, 4),
  ];
  numetal.tracks[7]!.activeClipIndex = 0;
  numetal.tracks[7]!.clips[0].notes = [
    makeNote(74, 0, 4, 0.55), makeNote(77, 8, 4, 0.55),
    makeNote(76, 16, 4, 0.55), makeNote(73, 24, 4, 0.55),
  ];

  return [pixel, numetal];
}

/**
 * 8-Track Clip Launcher engine routed into AudioEngine master bus (before Tone.Limiter(-1))
 * with 1:1 RGB mirroring to Novation Launchpad Mini [MK3] (Ch1 static / Ch2 flash / Ch3 pulse).
 */
export class StudioEngine {
  private project: StudioProject;
  private isPlaying = false;
  private isRecording = false;
  private countInBeat = 0;
  private currentStep = 0;
  private selectedTrackIndex = 0;
  private selectedClipIndex = 0;
  private launchpadBank: 'A' | 'B' = 'A';

  private stepTimer: ReturnType<typeof setInterval> | null = null;
  private countInTimer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<(state: StudioEngineState) => void>();

  // Synthesized track voices connected before Tone.Limiter(-1)
  private masterOut: Tone.Gain | null = null;
  private metronomeHi: Tone.Synth | null = null;
  private metronomeLo: Tone.Synth | null = null;
  private drumKick: Tone.MembraneSynth | null = null;
  private drumSnareBody: Tone.MembraneSynth | null = null;
  private drumSnare: Tone.NoiseSynth | null = null;
  private drumHatFilter: Tone.Filter | null = null;
  private drumHat: Tone.NoiseSynth | null = null;
  private synthVoices: Array<Tone.PolySynth<Tone.Synth>> = [];

  private midiRouter: MultiMidiRouter | null = null;
  private micSampler: MicSampler | null = null;
  private realNoteTrigger:
    | ((instrumentId: string, midi: number, velocity: number, durSec: number) => boolean)
    | null = null;
  private instrumentPreloader: ((instrumentId: string) => void) | null = null;

  constructor(initialProject: StudioProject = createDemoStudioProjects()[0]!) {
    this.project = structuredClone(initialProject);
  }

  attachAudioAndMidi(
    masterDestination: Tone.ToneAudioNode,
    midiRouter: MultiMidiRouter,
    micSampler: MicSampler,
    realNoteTrigger?: (instrumentId: string, midi: number, velocity: number, durSec: number) => boolean,
    instrumentPreloader?: (instrumentId: string) => void
  ): void {
    this.midiRouter = midiRouter;
    this.micSampler = micSampler;
    if (realNoteTrigger) this.realNoteTrigger = realNoteTrigger;
    if (instrumentPreloader) {
      this.instrumentPreloader = instrumentPreloader;
      for (const tr of this.project.tracks) {
        if (tr.activeClipIndex !== null) {
          this.instrumentPreloader(tr.instrumentId);
        }
      }
    }
    if (this.masterOut) return;

    this.masterOut = new Tone.Gain(0.85).connect(masterDestination);
    this.metronomeHi = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
      volume: -10,
    }).connect(this.masterOut);
    this.metronomeLo = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 },
      volume: -14,
    }).connect(this.masterOut);

    this.drumKick = new Tone.MembraneSynth({ volume: -4 }).connect(this.masterOut);
    this.drumSnareBody = new Tone.MembraneSynth({
      pitchDecay: 0.025,
      octaves: 2,
      envelope: { attack: 0.004, decay: 0.1, sustain: 0, release: 0.06 },
      volume: -8,
    }).connect(this.masterOut);
    this.drumSnare = new Tone.NoiseSynth({
      envelope: { attack: 0.004, decay: 0.14, sustain: 0, release: 0.05 },
      volume: -9,
    }).connect(this.masterOut);
    this.drumHatFilter = new Tone.Filter({ type: 'highpass', frequency: 7500 }).connect(this.masterOut);
    this.drumHat = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.003, decay: 0.045, sustain: 0, release: 0.02 },
      volume: -14,
    }).connect(this.drumHatFilter);

    const oscTypes: Array<'sawtooth' | 'triangle' | 'fatsawtooth' | 'square' | 'sine'> = [
      'sawtooth',
      'sawtooth',
      'triangle',
      'fatsawtooth',
      'fatsawtooth',
      'square',
      'triangle',
      'sine',
    ];
    this.synthVoices = oscTypes.map((osc) => {
      const s = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: osc } as never,
        envelope: { attack: 0.008, decay: 0.25, sustain: 0.45, release: 0.22 },
        volume: -11,
      }).connect(this.masterOut!);
      s.maxPolyphony = 6;
      return s;
    });
  }

  getState(): StudioEngineState {
    return {
      project: structuredClone(this.project),
      isPlaying: this.isPlaying,
      isRecording: this.isRecording,
      countInBeat: this.countInBeat,
      currentStep: this.currentStep,
      selectedTrackIndex: this.selectedTrackIndex,
      selectedClipIndex: this.selectedClipIndex,
      launchpadBank: this.launchpadBank,
    };
  }

  /** Expand or collapse between 8 tracks (Free) and 16 tracks (BBS PRO). */
  setTrackCount(count: 8 | 16): void {
    if (count === 16 && this.project.tracks.length < 16) {
      for (let i = this.project.tracks.length; i < 16; i += 1) {
        const template = TRACK_DEFAULTS[i % TRACK_DEFAULTS.length]!;
        this.project.tracks.push({
          id: `track-${i}`,
          index: i,
          nameKey: template.nameKey,
          instrumentId: template.instrumentId,
          volume: 0.78,
          muted: false,
          solo: false,
          colorHex: template.colorHex,
          launchpadColor: template.launchpadColor,
          midiDeviceId: 'all',
          activeClipIndex: null,
          clips: createEmptyClips(i, this.project.loopBars),
        });
      }
    } else if (count === 8 && this.project.tracks.length > 8) {
      this.project.tracks = this.project.tracks.slice(0, 8);
      this.launchpadBank = 'A';
      this.selectedTrackIndex = Math.min(7, this.selectedTrackIndex);
    }
    this.syncLaunchpadGrid();
    this.emit();
  }

  setLaunchpadBank(bank: 'A' | 'B'): void {
    this.launchpadBank = bank === 'B' && this.project.tracks.length >= 16 ? 'B' : 'A';
    this.syncLaunchpadGrid();
    this.emit();
  }

  subscribe(listener: (state: StudioEngineState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  loadProject(project: StudioProject): void {
    this.stop();
    this.project = structuredClone(project);
    this.selectedTrackIndex = 0;
    this.selectedClipIndex = 0;
    this.syncLaunchpadGrid();
    this.emit();
  }

  setBpm(bpm: number): void {
    this.project.bpm = Math.max(60, Math.min(220, Math.round(bpm)));
    if (this.isPlaying) {
      this.restartStepTimer();
    }
    this.emit();
  }

  setLoopBars(bars: 1 | 2 | 4 | 8): void {
    this.project.loopBars = bars;
    this.emit();
  }

  setMetronome(enabled: boolean): void {
    this.project.metronomeEnabled = enabled;
    this.emit();
  }

  setQuantize(mode: StudioQuantizeMode): void {
    this.project.quantize = mode;
    this.emit();
  }

  setProjectName(name: string): void {
    this.project.name = name;
    this.emit();
  }

  selectClipSlot(trackIndex: number, clipIndex: number): void {
    this.selectedTrackIndex = Math.max(0, Math.min(this.project.tracks.length - 1, trackIndex));
    this.selectedClipIndex = Math.max(0, Math.min(3, clipIndex));
    this.emit();
  }

  toggleClipLaunch(trackIndex: number, clipIndex: number): void {
    const track = this.project.tracks[trackIndex];
    if (!track) return;
    track.activeClipIndex = track.activeClipIndex === clipIndex ? null : clipIndex;
    this.selectedTrackIndex = trackIndex;
    this.selectedClipIndex = clipIndex;
    if (track.activeClipIndex !== null && !this.isPlaying) {
      this.start();
    }
    this.syncLaunchpadGrid();
    this.emit();
  }

  launchScene(sceneIndex: number): void {
    for (const track of this.project.tracks) {
      const clip = track.clips[sceneIndex];
      track.activeClipIndex = clip && clip.notes.length > 0 ? sceneIndex : null;
    }
    if (!this.isPlaying) {
      this.start();
    }
    this.syncLaunchpadGrid();
    this.emit();
  }

  updateTrack(trackIndex: number, patch: Partial<StudioTrack>): void {
    const track = this.project.tracks[trackIndex];
    if (!track) return;
    Object.assign(track, patch);
    this.syncLaunchpadGrid();
    this.emit();
  }

  togglePianoRollNote(trackIndex: number, clipIndex: number, midi: number, step: number, durationSteps = 2): void {
    const clip = this.project.tracks[trackIndex]?.clips[clipIndex];
    if (!clip) return;
    const existingIdx = clip.notes.findIndex((n) => n.midi === midi && n.startStep === step);
    if (existingIdx >= 0) {
      clip.notes.splice(existingIdx, 1);
    } else {
      clip.notes.push(makeNote(midi, step, durationSteps, 0.85));
      this.triggerTrackNote(trackIndex, midi, 0.85, 0.25);
    }
    this.syncLaunchpadGrid();
    this.emit();
  }

  clearClip(trackIndex: number, clipIndex: number): void {
    const clip = this.project.tracks[trackIndex]?.clips[clipIndex];
    if (!clip) return;
    clip.notes = [];
    this.syncLaunchpadGrid();
    this.emit();
  }

  /** Capture incoming MIDI Note On during live recording (with quantization & Multi-MIDI routing). */
  recordIncomingMidiNote(deviceId: string, midi: number, velocity: number): void {
    if (!this.isRecording || !this.isPlaying) return;
    const totalSteps = this.project.loopBars * 16;
    let targetStep = this.currentStep % totalSteps;
    if (this.project.quantize === '1/8') {
      targetStep = Math.round(targetStep / 2) * 2 % totalSteps;
    }

    // Route to matching Multi-MIDI track(s), or fallback to currently selected track
    const matchingTracks = this.project.tracks.filter(
      (tr) => tr.midiDeviceId !== 'all' && tr.midiDeviceId === deviceId
    );
    const targets =
      matchingTracks.length > 0 ? matchingTracks : [this.project.tracks[this.selectedTrackIndex]!];

    for (const track of targets) {
      const clipIdx = track.activeClipIndex ?? this.selectedClipIndex;
      track.activeClipIndex = clipIdx;
      const clip = track.clips[clipIdx];
      if (!clip) continue;
      clip.notes.push(makeNote(midi, targetStep, 2, velocity));
    }
    this.syncLaunchpadGrid();
    this.emit();
  }

  start(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.currentStep = 0;
    this.restartStepTimer();
    this.syncLaunchpadGrid();
    this.emit();
  }

  /** Start recording with a 4-beat count-in (1-2-3-4). */
  startRecordWithCountIn(): void {
    if (this.isRecording) {
      this.isRecording = false;
      this.syncLaunchpadGrid();
      this.emit();
      return;
    }

    if (this.countInTimer) {
      clearInterval(this.countInTimer);
      this.countInTimer = null;
    }

    const beatMs = 60000 / Math.max(60, this.project.bpm);
    this.countInBeat = 1;
    this.metronomeHi?.triggerAttackRelease('C6', '32n');
    this.emit();

    this.countInTimer = setInterval(() => {
      this.countInBeat += 1;
      if (this.countInBeat <= 4) {
        this.metronomeLo?.triggerAttackRelease('G5', '32n');
        this.emit();
      } else {
        if (this.countInTimer) {
          clearInterval(this.countInTimer);
          this.countInTimer = null;
        }
        this.countInBeat = 0;
        this.isRecording = true;
        const track = this.project.tracks[this.selectedTrackIndex];
        if (track && track.activeClipIndex === null) {
          track.activeClipIndex = this.selectedClipIndex;
        }
        if (!this.isPlaying) {
          this.start();
        } else {
          this.syncLaunchpadGrid();
          this.emit();
        }
      }
    }, beatMs);
  }

  stop(): void {
    if (this.stepTimer) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.countInTimer) {
      clearInterval(this.countInTimer);
      this.countInTimer = null;
    }
    this.isPlaying = false;
    this.isRecording = false;
    this.countInBeat = 0;
    this.currentStep = 0;
    this.syncLaunchpadGrid();
    this.emit();
  }

  /** Mirror active bank (Bank A = tracks 1-8, Bank B = tracks 9-16) 1:1 onto Launchpad Mini [MK3] LEDs. */
  syncLaunchpadGrid(): void {
    if (!this.midiRouter) return;
    const bankOffset = this.launchpadBank === 'B' && this.project.tracks.length >= 16 ? 8 : 0;
    for (let col = 0; col < 8; col += 1) {
      const trackIdx = bankOffset + col;
      const track = this.project.tracks[trackIdx];
      if (!track) continue;
      for (let sceneIdx = 0; sceneIdx < 4; sceneIdx += 1) {
        const row = 7 - sceneIdx; // top 4 rows of 8x8 Launchpad
        const note = padGridToLaunchpadNote(row, col);
        const clip = track.clips[sceneIdx];
        const isActive = track.activeClipIndex === sceneIdx;
        const isRecSlot =
          this.isRecording &&
          trackIdx === this.selectedTrackIndex &&
          sceneIdx === this.selectedClipIndex;

        if (isRecSlot) {
          // Ch2 flashing red for recording slot
          this.midiRouter.setLaunchpadPadPalette(note, 5, 'flashing');
        } else if (isActive && this.isPlaying) {
          // Ch3 pulsing track color for playing clip
          this.midiRouter.setLaunchpadPadPalette(note, track.launchpadColor, 'pulsing');
        } else if (clip && clip.notes.length > 0) {
          // Ch1 static track color for recorded clip
          this.midiRouter.setLaunchpadPadPalette(note, track.launchpadColor, 'static');
        } else {
          // Off for empty slot
          this.midiRouter.setLaunchpadPadPalette(note, 0, 'static');
        }
      }
    }
  }

  dispose(): void {
    this.stop();
    this.metronomeHi?.dispose();
    this.metronomeLo?.dispose();
    this.drumKick?.dispose();
    this.drumSnareBody?.dispose();
    this.drumSnare?.dispose();
    this.drumHat?.dispose();
    this.drumHatFilter?.dispose();
    for (const s of this.synthVoices) s.dispose();
    this.synthVoices = [];
    this.masterOut?.dispose();
    this.masterOut = null;
  }

  private restartStepTimer(): void {
    if (this.stepTimer) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    const stepMs = 60000 / Math.max(60, this.project.bpm) / 4;
    this.stepTimer = setInterval(() => this.onStepTick(), stepMs);
  }

  private onStepTick(): void {
    const totalSteps = this.project.loopBars * 16;
    const step = this.currentStep % totalSteps;
    const stepSec = 60 / Math.max(60, this.project.bpm) / 4;

    if (this.project.metronomeEnabled && step % 4 === 0) {
      if (step % 16 === 0) {
        this.metronomeHi?.triggerAttackRelease('C6', '32n');
      } else {
        this.metronomeLo?.triggerAttackRelease('G5', '32n');
      }
    }

    const anySolo = this.project.tracks.some((tr) => tr.solo);
    for (const track of this.project.tracks) {
      if (track.muted || (anySolo && !track.solo)) continue;
      if (track.activeClipIndex === null) continue;
      const clip = track.clips[track.activeClipIndex];
      if (!clip || clip.notes.length === 0) continue;

      for (const n of clip.notes) {
        if (n.startStep % totalSteps === step) {
          const durSec = Math.max(0.06, n.durationSteps * stepSec);
          this.triggerTrackNote(track.index, n.midi, n.velocity * track.volume, durSec);
        }
      }
    }

    this.currentStep = (step + 1) % totalSteps;
    this.emit();
  }

  private triggerTrackNote(trackIndex: number, midi: number, velocity: number, durSec: number): void {
    const track = this.project.tracks[trackIndex];
    if (!track) return;
    const vel = Math.max(0.05, Math.min(1, velocity));
    const now = Tone.now();

    if (track.instrumentId === 'mic-sampler' && this.micSampler?.getState().hasSample) {
      this.micSampler.playChromaticNote(midi, vel);
      setTimeout(() => this.micSampler?.releaseChromaticNote(midi), Math.round(durSec * 1000));
      return;
    }

    // Play with our real bundled HD multisamples, real drum kits, Frankensound, or user samples!
    if (this.realNoteTrigger?.(track.instrumentId, midi, vel, durSec)) {
      return;
    }

    if (trackIndex === 0 || track.instrumentId.includes('kit')) {
      if (midi <= 36) this.drumKick?.triggerAttackRelease('C1', '8n', now, vel);
      else if (midi <= 40) {
        this.drumSnareBody?.triggerAttackRelease('E3', '16n', now, vel * 0.8);
        this.drumSnare?.triggerAttackRelease('16n', now, vel);
      } else this.drumHat?.triggerAttackRelease('32n', now, vel * 0.75);
      return;
    }

    const voice = this.synthVoices[trackIndex % Math.max(1, this.synthVoices.length)];
    if (voice) {
      const freq = Tone.Frequency(midi, 'midi').toFrequency();
      voice.triggerAttackRelease(freq, durSec, now, vel);
    }
  }

  /** Generates a fresh, musical 4-track banger groove on 1 click so beginners hear instant magic. */
  generateInstantBanger(style?: 'metal' | 'pixel' | 'cyberpunk' | 'grunge'): void {
    const styles: ReadonlyArray<'metal' | 'pixel' | 'cyberpunk' | 'grunge'> = [
      'metal',
      'pixel',
      'cyberpunk',
      'grunge',
    ];
    const picked = style ?? styles[Math.floor(Math.random() * styles.length)]!;

    const configs = {
      metal: {
        name: `Metal Riff #${Math.floor(10 + Math.random() * 89)}`,
        bpm: 138,
        roots: [40, 40, 43, 45], // E - E - G - A
        leadScale: [64, 67, 69, 71, 74, 76],
        kickSteps: [0, 2, 6, 8, 10, 14, 16, 18, 22, 24, 26, 28],
        snareSteps: [4, 12, 20, 28],
      },
      pixel: {
        name: `Pixel Boss #${Math.floor(10 + Math.random() * 89)}`,
        bpm: 152,
        roots: [38, 41, 45, 43], // Dm - F - A - G
        leadScale: [62, 65, 67, 69, 72, 74],
        kickSteps: [0, 4, 8, 12, 16, 20, 24, 28],
        snareSteps: [4, 12, 20, 28, 30],
      },
      cyberpunk: {
        name: `Cyber Pulse #${Math.floor(10 + Math.random() * 89)}`,
        bpm: 122,
        roots: [36, 36, 39, 43], // Cm - Cm - Eb - G
        leadScale: [60, 63, 65, 67, 70, 72],
        kickSteps: [0, 4, 8, 12, 16, 20, 24, 28],
        snareSteps: [4, 12, 20, 28],
      },
      grunge: {
        name: `Seattle Fuzz #${Math.floor(10 + Math.random() * 89)}`,
        bpm: 114,
        roots: [41, 46, 44, 48], // F - Bb - Ab - C
        leadScale: [65, 68, 70, 72, 75, 77],
        kickSteps: [0, 6, 8, 16, 22, 24],
        snareSteps: [4, 12, 20, 28],
      },
    } as const;

    const cfg = configs[picked];
    const proj = createEmptyProject(cfg.name, cfg.bpm);
    proj.loopBars = 2;

    // Track 0: Drums
    const drumNotes: StudioClipNote[] = [];
    for (const s of cfg.kickSteps) drumNotes.push(makeNote(36, s, 1, 0.92));
    for (const s of cfg.snareSteps) drumNotes.push(makeNote(38, s, 1, 0.88));
    for (let s = 0; s < 32; s += 2) drumNotes.push(makeNote(42, s, 1, s % 4 === 0 ? 0.65 : 0.45));
    proj.tracks[0]!.activeClipIndex = 0;
    proj.tracks[0]!.clips[0].notes = drumNotes;

    // Track 1: Driving Bass
    const bassNotes: StudioClipNote[] = [];
    for (let bar = 0; bar < 4; bar += 1) {
      const root = cfg.roots[bar % cfg.roots.length]!;
      const baseStep = bar * 8;
      bassNotes.push(makeNote(root, baseStep, 2, 0.9));
      bassNotes.push(makeNote(root, baseStep + 3, 2, 0.8));
      bassNotes.push(makeNote(root + 12, baseStep + 6, 2, 0.78));
    }
    proj.tracks[1]!.activeClipIndex = 0;
    proj.tracks[1]!.clips[0].notes = bassNotes;

    // Track 3: Power Chords / Guitar
    const chordNotes: StudioClipNote[] = [];
    for (let bar = 0; bar < 4; bar += 1) {
      const root = cfg.roots[bar % cfg.roots.length]! + 12;
      const baseStep = bar * 8;
      chordNotes.push(makeNote(root, baseStep, 4, 0.82));
      chordNotes.push(makeNote(root + 7, baseStep, 4, 0.78));
    }
    proj.tracks[3]!.activeClipIndex = 0;
    proj.tracks[3]!.clips[0].notes = chordNotes;

    // Track 5: Catchy Lead Melody (musical motif from chosen scale)
    const leadNotes: StudioClipNote[] = [];
    const motifSteps = [0, 2, 4, 8, 10, 12, 16, 18, 20, 24, 26, 28];
    motifSteps.forEach((step, idx) => {
      const pickIdx =
        idx % 4 === 0
          ? 0
          : Math.min(cfg.leadScale.length - 1, Math.floor(Math.random() * cfg.leadScale.length));
      const note = cfg.leadScale[pickIdx]!;
      leadNotes.push(makeNote(note, step, idx % 3 === 2 ? 4 : 2, 0.86));
    });
    proj.tracks[5]!.activeClipIndex = 0;
    proj.tracks[5]!.clips[0].notes = leadNotes;

    this.loadProject(proj);
    this.start();
  }

  private emit(): void {
    const snap = this.getState();
    for (const fn of this.listeners) fn(snap);
  }
}
