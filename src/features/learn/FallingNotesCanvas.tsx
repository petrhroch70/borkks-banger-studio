import { useEffect, useRef } from 'react';
import type { LearnSong, SongNoteEvent, SongSectionLabel } from '../../assets/songs/types';
import {
  buildSectionBreakdown,
  gradeTimingDelta,
  scoreForGrade,
  type HitGrade,
  type LearnSessionResult,
} from '../../core/learn/learnEvaluator';
import type { MidiNormalizedEvent } from '../../core/midi/types';
import { useStudioStore } from '../../store/useStudioStore';

export type LearnHandMode = 'both' | 'right' | 'left';
export type KeyboardCalibSize = 'auto' | 25 | 61 | 88;

interface FallingNotesCanvasProps {
  song: LearnSong;
  playing: boolean;
  speedPercent: number; // 40..120
  handMode: LearnHandMode;
  waitMode: boolean;
  demoListenMode: boolean;
  backingDrums: boolean;
  latencyOffsetMs: number;
  loopEnabled: boolean;
  loopStartBeat: number;
  loopEndBeat: number;
  keyboardSize: KeyboardCalibSize;
  virtualMidiEnabled: boolean;
  virtualOctave: number;
  resetToken: number;
  accentColor: string;
  onMeasureChange: (beat: number) => void;
  onComplete: (result: LearnSessionResult) => void;
}

interface FloatingJudgement {
  label: string;
  subLabel: string;
  color: string;
  x: number;
  createdAt: number;
}

interface HitParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface LaneBeam {
  x: number;
  width: number;
  color: string;
  createdAt: number;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

// Matches VirtualMidiAdapter PC_KEY_TO_SEMITONE offsets relative to baseOctave
const SEMITONE_TO_PC_KEY: Readonly<Record<number, string>> = {
  0: 'Z',
  1: 'S',
  2: 'X',
  3: 'D',
  4: 'C',
  5: 'V',
  6: 'G',
  7: 'B',
  8: 'H',
  9: 'N',
  10: 'J',
  11: 'M',
  12: 'Q',
  13: '2',
  14: 'W',
  15: '3',
  16: 'E',
  17: 'R',
  18: '5',
  19: 'T',
  20: '6',
  21: 'Y',
  22: '7',
  23: 'U',
  24: 'I',
  25: '9',
  26: 'O',
  27: '0',
  28: 'P',
};

function isBlackKey(midi: number): boolean {
  const m = ((midi % 12) + 12) % 12;
  return m === 1 || m === 3 || m === 6 || m === 8 || m === 10;
}

function formatMidiNote(midi: number): string {
  const oct = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[((midi % 12) + 12) % 12] ?? 'C'}${oct}`;
}

function getPcKeyForMidi(midi: number, virtualOctave: number): string | null {
  const baseMidi = (virtualOctave + 1) * 12;
  const offset = midi - baseMidi;
  return SEMITONE_TO_PC_KEY[offset] ?? null;
}

function getCalibRange(
  size: KeyboardCalibSize,
  song: LearnSong,
  handMode: LearnHandMode
): { min: number; max: number } {
  if (size === 25) return { min: 48, max: 72 }; // C3..C5
  if (size === 88) return { min: 21, max: 108 }; // A0..C8
  if (size === 61) return { min: 36, max: 96 }; // C2..C7

  // 'auto': tightly zoom around the playable notes (~2 octaves) for big, fun, clickable keys
  const relevant = song.notes.filter((n) => handMode === 'both' || n.hand === handMode);
  const source = relevant.length > 0 ? relevant : song.notes;
  let minNote = 48;
  let maxNote = 72;
  if (source.length > 0) {
    minNote = Math.min(...source.map((n) => n.midi));
    maxNote = Math.max(...source.map((n) => n.midi));
  }

  let min = Math.max(24, minNote - 2);
  let max = Math.min(96, maxNote + 2);
  // Ensure at least 24 semitones (~2 octaves) so keys feel well-proportioned
  while (max - min < 24) {
    if (min > 24) min -= 1;
    if (max - min < 24 && max < 96) max += 1;
    if (min <= 24 && max >= 96) break;
  }
  // Align edges cleanly to white keys
  while (isBlackKey(min) && min > 24) min -= 1;
  while (isBlackKey(max) && max < 96) max += 1;
  return { min, max };
}

function getMultiplierForCombo(combo: number): number {
  if (combo >= 22) return 4;
  if (combo >= 12) return 3;
  if (combo >= 5) return 2;
  return 1;
}

const GRADE_STYLE: Readonly<Record<HitGrade, { label: string; color: string }>> = {
  perfect: { label: 'PERFECT!', color: '#22d3ee' },
  great: { label: 'GREAT!', color: '#4ade80' },
  good: { label: 'GOOD', color: '#facc15' },
  miss: { label: 'MISS', color: '#f43f5e' },
};

/**
 * High-energy 60 FPS Arcade Falling Notes Canvas Engine.
 * Features: 3-2-1-GO countdown, synced backing drums, Auto-Zoom big keys with note + PC key labels,
 * Guide Glow, particle hit explosions, light beams, x1..x4 OVERDRIVE multiplier, and live 1-3★ HUD.
 */
export function FallingNotesCanvas({
  song,
  playing,
  speedPercent,
  handMode,
  waitMode,
  demoListenMode,
  backingDrums,
  latencyOffsetMs,
  loopEnabled,
  loopStartBeat,
  loopEndBeat,
  keyboardSize,
  virtualMidiEnabled,
  virtualOctave,
  resetToken,
  accentColor,
  onMeasureChange,
  onComplete,
}: FallingNotesCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const subscribeMidiEvents = useStudioStore((s) => s.subscribeMidiEvents);
  const playAuxNote = useStudioStore((s) => s.playAuxNote);
  const triggerDrumPadKind = useStudioStore((s) => s.triggerDrumPadKind);
  const noteOn = useStudioStore((s) => s.noteOn);
  const noteOff = useStudioStore((s) => s.noteOff);

  const propsRef = useRef({
    song,
    playing,
    speedPercent,
    handMode,
    waitMode,
    demoListenMode,
    backingDrums,
    latencyOffsetMs,
    loopEnabled,
    loopStartBeat,
    loopEndBeat,
    keyboardSize,
    virtualMidiEnabled,
    virtualOctave,
    accentColor,
    onMeasureChange,
    onComplete,
  });
  propsRef.current = {
    song,
    playing,
    speedPercent,
    handMode,
    waitMode,
    demoListenMode,
    backingDrums,
    latencyOffsetMs,
    loopEnabled,
    loopStartBeat,
    loopEndBeat,
    keyboardSize,
    virtualMidiEnabled,
    virtualOctave,
    accentColor,
    onMeasureChange,
    onComplete,
  };

  // Mutable simulation state kept in ref for 0-allocation 60 FPS loop
  const simRef = useRef({
    currentBeat: -4, // 4-beat countdown (3, 2, 1, GO!)
    lastDrumEighth: -999,
    lastCountdownBeat: -999,
    judgedIds: new Set<string>(),
    auxPlayedIds: new Set<string>(),
    activeKeys: new Set<number>(),
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfect: 0,
    great: 0,
    good: 0,
    miss: 0,
    waitingForNotes: new Set<number>(),
    popups: [] as FloatingJudgement[],
    particles: [] as HitParticle[],
    beams: [] as LaneBeam[],
    screenFlash: 0,
    sectionStats: {
      intro: { hits: 0, total: 0 },
      riff: { hits: 0, total: 0 },
      verse: { hits: 0, total: 0 },
      chorus: { hits: 0, total: 0 },
      solo: { hits: 0, total: 0 },
    } as Record<SongSectionLabel, { hits: number; total: number }>,
    lastReportedMeasure: -1,
    finished: false,
  });

  // Reset simulation when song or resetToken changes
  useEffect(() => {
    const sim = simRef.current;
    const cfg = propsRef.current;
    sim.currentBeat = cfg.loopEnabled
      ? cfg.loopStartBeat - 1.5
      : cfg.waitMode || cfg.demoListenMode
        ? -0.75
        : -4;
    sim.lastDrumEighth = -999;
    sim.lastCountdownBeat = -999;
    sim.judgedIds.clear();
    sim.auxPlayedIds.clear();
    sim.score = 0;
    sim.combo = 0;
    sim.maxCombo = 0;
    sim.perfect = 0;
    sim.great = 0;
    sim.good = 0;
    sim.miss = 0;
    sim.waitingForNotes.clear();
    sim.popups = [];
    sim.particles = [];
    sim.beams = [];
    sim.screenFlash = 0;
    sim.sectionStats = {
      intro: { hits: 0, total: 0 },
      riff: { hits: 0, total: 0 },
      verse: { hits: 0, total: 0 },
      chorus: { hits: 0, total: 0 },
      solo: { hits: 0, total: 0 },
    };
    sim.lastReportedMeasure = -1;
    sim.finished = false;
  }, [song.id, resetToken]);

  // Direct MIDI subscription for hit grading, particles & Wait Mode release
  useEffect(() => {
    const isPlayerNote = (n: SongNoteEvent, mode: LearnHandMode) =>
      mode === 'both' || n.hand === mode;

    const unsub = subscribeMidiEvents((event: MidiNormalizedEvent) => {
      const sim = simRef.current;
      const cfg = propsRef.current;

      if (event.type === 'noteOff') {
        sim.activeKeys.delete(event.note);
        return;
      }
      if (event.type !== 'noteOn') return;

      sim.activeKeys.add(event.note);
      if (!cfg.playing || sim.finished || cfg.demoListenMode) return;

      const effectiveBpm = cfg.song.bpm * (cfg.speedPercent / 100);
      const secPerBeat = 60 / Math.max(30, effectiveBpm);
      const beatsPerSec = effectiveBpm / 60;
      // Apply user-calibrated audio/visual latency compensation!
      const compensatedBeat = sim.currentBeat - (cfg.latencyOffsetMs / 1000) * beatsPerSec;
      const hitWindowBeats = Math.max(0.55, 0.3 / secPerBeat);

      let bestNote: SongNoteEvent | null = null;
      let bestDeltaBeats = Infinity;

      for (const n of cfg.song.notes) {
        if (sim.judgedIds.has(n.id)) continue;
        if (!isPlayerNote(n, cfg.handMode)) continue;
        if (n.midi !== event.note) continue;
        const delta = Math.abs(n.startBeat - compensatedBeat);
        if (delta <= hitWindowBeats && delta < bestDeltaBeats) {
          bestDeltaBeats = delta;
          bestNote = n;
        }
      }

      if (bestNote) {
        sim.judgedIds.add(bestNote.id);
        sim.waitingForNotes.delete(bestNote.midi);
        const absDeltaSec = bestDeltaBeats * secPerBeat;
        const grade: HitGrade =
          cfg.waitMode && absDeltaSec <= 0.22 ? 'perfect' : gradeTimingDelta(absDeltaSec);

        if (grade === 'miss') {
          sim.miss += 1;
          sim.combo = 0;
        } else {
          if (grade === 'perfect') sim.perfect += 1;
          else if (grade === 'great') sim.great += 1;
          else sim.good += 1;
          sim.combo += 1;
          sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
        }

        const mult = getMultiplierForCombo(sim.combo);
        const pts = scoreForGrade(grade) * mult;
        sim.score += pts;

        const secBucket = sim.sectionStats[bestNote.section];
        secBucket.total += 1;
        if (grade !== 'miss') secBucket.hits += 1;

        const canvas = canvasRef.current;
        const w = canvas?.width ?? 1200;
        const h = canvas?.height ?? 460;
        const keyHeight = 104;
        const hitLineY = h - keyHeight;

        const range = getCalibRange(cfg.keyboardSize, cfg.song, cfg.handMode);
        const normX = (bestNote.midi - range.min) / Math.max(1, range.max - range.min);
        const clampedNormX = Math.max(0.06, Math.min(0.94, normX));
        const pxX = clampedNormX * w;
        const style = GRADE_STYLE[grade];
        const hitColor = mult >= 4 ? '#facc15' : style.color;

        sim.popups.push({
          label: style.label,
          subLabel: pts > 0 ? `+${pts}` : '',
          color: hitColor,
          x: clampedNormX,
          createdAt: performance.now(),
        });

        // Spawn juicy hit particles + lane light beam
        if (grade !== 'miss') {
          const count = grade === 'perfect' ? 20 : 12;
          for (let i = 0; i < count; i += 1) {
            const angle = -Math.PI * (0.1 + Math.random() * 0.8);
            const speed = 90 + Math.random() * 240;
            sim.particles.push({
              x: pxX + (Math.random() - 0.5) * 26,
              y: hitLineY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 40,
              size: 2.5 + Math.random() * 4,
              color: i % 3 === 0 ? '#ffffff' : hitColor,
              life: 0,
              maxLife: 0.38 + Math.random() * 0.28,
            });
          }
          sim.beams.push({
            x: pxX - 24,
            width: 48,
            color: hitColor,
            createdAt: performance.now(),
          });
          if (sim.combo === 5 || sim.combo === 12 || sim.combo === 22) {
            sim.screenFlash = 0.5;
          }
        }
      }
    });

    return unsub;
  }, [subscribeMidiEvents]);

  // Main 60 FPS Canvas animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dtSec = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      const cfg = propsRef.current;
      const sim = simRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const topHudH = 44;
      const keyHeight = 104;
      const hitLineY = h - keyHeight;
      const playAreaH = hitLineY - topHudH;
      const beatsVisible = 5.5;
      const pxPerBeat = playAreaH / beatsVisible;

      const effectiveBpm = cfg.song.bpm * (cfg.speedPercent / 100);
      const beatsPerSec = effectiveBpm / 60;
      const isPlayerNote = (n: SongNoteEvent) => cfg.handMode === 'both' || n.hand === cfg.handMode;

      // Advance simulation if playing
      if (cfg.playing && !sim.finished) {
        let shouldWait = false;
        sim.waitingForNotes.clear();

        if (cfg.waitMode && !cfg.demoListenMode && sim.currentBeat >= -0.05) {
          for (const n of cfg.song.notes) {
            if (sim.judgedIds.has(n.id)) continue;
            if (!isPlayerNote(n)) continue;
            if (n.startBeat <= sim.currentBeat + 0.04 && n.startBeat >= sim.currentBeat - 0.65) {
              shouldWait = true;
              sim.waitingForNotes.add(n.midi);
            }
          }
        }

        if (!shouldWait) {
          sim.currentBeat += dtSec * beatsPerSec;
        }

        // Demo Listen Mode: auto-play BOTH hands cleanly so player hears the song first
        if (cfg.demoListenMode && sim.currentBeat >= 0) {
          for (const n of cfg.song.notes) {
            if (sim.auxPlayedIds.has(n.id)) continue;
            if (n.startBeat <= sim.currentBeat && n.startBeat >= sim.currentBeat - 0.25) {
              sim.auxPlayedIds.add(n.id);
              const durSec = n.durationBeats / Math.max(0.5, beatsPerSec);
              playAuxNote(n.midi, durSec, n.velocity * 0.88);
              sim.activeKeys.add(n.midi);
              window.setTimeout(() => sim.activeKeys.delete(n.midi), Math.max(120, durSec * 850));
            }
          }
        }

        // Countdown audio pulses (-4, -3, -2, -1)
        if (sim.currentBeat < 0 && sim.currentBeat >= -4) {
          const cdBeat = Math.floor(sim.currentBeat);
          if (cdBeat !== sim.lastCountdownBeat) {
            sim.lastCountdownBeat = cdBeat;
            void triggerDrumPadKind(cdBeat === -1 ? 'snare' : 'hihatClosed', cdBeat === -1 ? 0.65 : 0.45);
          }
        }

        // Synced Backing Drum Groove during Arcade / Flow playback
        if (cfg.backingDrums && !shouldWait && sim.currentBeat >= 0) {
          const eighthIdx = Math.floor(sim.currentBeat * 2);
          if (eighthIdx !== sim.lastDrumEighth) {
            sim.lastDrumEighth = eighthIdx;
            const stepInBar = ((eighthIdx % 8) + 8) % 8;
            if (stepInBar === 0 || stepInBar === 4) {
              void triggerDrumPadKind('kick', 0.58);
              void triggerDrumPadKind('hihatClosed', 0.3);
            } else if (stepInBar === 2 || stepInBar === 6) {
              void triggerDrumPadKind('snare', 0.5);
              void triggerDrumPadKind('hihatClosed', 0.28);
            } else {
              void triggerDrumPadKind('hihatClosed', 0.22);
            }
          }
        }

        // Auto-play accompaniment hand when practicing single hand
        if (!cfg.demoListenMode && cfg.handMode !== 'both') {
          for (const n of cfg.song.notes) {
            if (isPlayerNote(n) || sim.auxPlayedIds.has(n.id)) continue;
            if (n.startBeat <= sim.currentBeat && n.startBeat >= sim.currentBeat - 0.25) {
              sim.auxPlayedIds.add(n.id);
              const durSec = n.durationBeats / Math.max(0.5, beatsPerSec);
              playAuxNote(n.midi, durSec, n.velocity * 0.72);
            }
          }
        }

        // Mark missed notes once past miss window (when not in Wait Mode or Demo Listen)
        if (!cfg.waitMode && !cfg.demoListenMode && sim.currentBeat >= 0) {
          const missThresholdBeats = Math.max(0.45, 0.3 * beatsPerSec);
          for (const n of cfg.song.notes) {
            if (sim.judgedIds.has(n.id) || !isPlayerNote(n)) continue;
            if (sim.currentBeat - n.startBeat > missThresholdBeats) {
              sim.judgedIds.add(n.id);
              sim.miss += 1;
              sim.combo = 0;
              sim.sectionStats[n.section].total += 1;
              const range = getCalibRange(cfg.keyboardSize, cfg.song, cfg.handMode);
              const normX = (n.midi - range.min) / Math.max(1, range.max - range.min);
              sim.popups.push({
                label: 'MISS',
                subLabel: '',
                color: '#f43f5e',
                x: Math.max(0.08, Math.min(0.92, normX)),
                createdAt: now,
              });
            }
          }
        }

        // Handle A-B Loop
        if (cfg.loopEnabled && cfg.loopEndBeat > cfg.loopStartBeat) {
          if (sim.currentBeat >= cfg.loopEndBeat) {
            sim.currentBeat = cfg.loopStartBeat;
            sim.lastDrumEighth = Math.floor(sim.currentBeat * 2) - 1;
            for (const n of cfg.song.notes) {
              if (n.startBeat >= cfg.loopStartBeat && n.startBeat <= cfg.loopEndBeat) {
                sim.judgedIds.delete(n.id);
                sim.auxPlayedIds.delete(n.id);
              }
            }
          }
        }

        // Notify VexFlow only on measure change
        const curMeasure = Math.max(0, Math.floor(sim.currentBeat / 4));
        if (curMeasure !== sim.lastReportedMeasure) {
          sim.lastReportedMeasure = curMeasure;
          cfg.onMeasureChange(Math.max(0, sim.currentBeat));
        }

        // Check completion
        if (!cfg.loopEnabled && sim.currentBeat >= cfg.song.totalBeats + 1.5) {
          sim.finished = true;
          if (cfg.demoListenMode) {
            // In Demo Listen mode just stop cleanly without recording a fake score
            sim.currentBeat = 0;
            cfg.onComplete({
              songId: cfg.song.id,
              songTitle: cfg.song.title,
              score: 0,
              accuracyPercent: 0,
              maxCombo: 0,
              perfectCount: 0,
              greatCount: 0,
              goodCount: 0,
              missCount: 0,
              sections: [],
              isNewRecord: false,
              completedAt: Date.now(),
            });
            return;
          }
          const totalJudged = sim.perfect + sim.great + sim.good + sim.miss;
          const hitTotal = sim.perfect + sim.great + sim.good;
          const accuracyPercent =
            totalJudged > 0 ? Math.round((hitTotal / totalJudged) * 100) : 100;

          cfg.onComplete({
            songId: cfg.song.id,
            songTitle: cfg.song.title,
            score: Math.round(sim.score),
            accuracyPercent,
            maxCombo: sim.maxCombo,
            perfectCount: sim.perfect,
            greatCount: sim.great,
            goodCount: sim.good,
            missCount: sim.miss,
            sections: buildSectionBreakdown(sim.sectionStats),
            isNewRecord: false,
            completedAt: Date.now(),
          });
        }
      }

      // Update particles & flash
      sim.screenFlash = Math.max(0, sim.screenFlash - dtSec * 1.8);
      for (const pt of sim.particles) {
        pt.life += dtSec;
        pt.x += pt.vx * dtSec;
        pt.y += pt.vy * dtSec;
        pt.vy += 420 * dtSec; // gravity
      }
      sim.particles = sim.particles.filter((pt) => pt.life < pt.maxLife);
      sim.beams = sim.beams.filter((b) => now - b.createdAt < 240);

      // --- RENDER ARCADE CANVAS ---
      const mult = getMultiplierForCombo(sim.combo);
      const isOverdrive = mult >= 4;

      // Rich cyber-arcade dark stage gradient
      const bgGrad = ctx.createLinearGradient(0, topHudH, 0, hitLineY);
      bgGrad.addColorStop(0, isOverdrive ? '#1a1026' : '#090a10');
      bgGrad.addColorStop(1, isOverdrive ? '#140c1f' : '#0d1018');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const range = getCalibRange(cfg.keyboardSize, cfg.song, cfg.handMode);
      const whiteList: number[] = [];
      for (let m = range.min; m <= range.max; m += 1) {
        if (!isBlackKey(m)) whiteList.push(m);
      }
      const whiteW = w / Math.max(1, whiteList.length);

      const keyRectForMidi = (midi: number): { x: number; width: number; black: boolean } => {
        const clamped = Math.max(range.min, Math.min(range.max, midi));
        if (!isBlackKey(clamped)) {
          const idx = whiteList.indexOf(clamped);
          return { x: Math.max(0, idx) * whiteW, width: whiteW, black: false };
        }
        const prevWhiteIdx = whiteList.indexOf(clamped - 1);
        const bw = whiteW * 0.62;
        return {
          x: (Math.max(0, prevWhiteIdx) + 1) * whiteW - bw / 2,
          width: bw,
          black: true,
        };
      };

      // Subtle vertical octave/key lanes
      for (let i = 0; i < whiteList.length; i += 1) {
        const m = whiteList[i]!;
        if (m % 12 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          ctx.fillRect(i * whiteW, topHudH, whiteW, playAreaH);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.035)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(i * whiteW, topHudH);
        ctx.lineTo(i * whiteW, hitLineY);
        ctx.stroke();
      }

      // Beat & Measure grid lines
      const firstBeat = Math.floor(sim.currentBeat);
      const lastBeat = Math.ceil(sim.currentBeat + beatsVisible + 1);
      for (let b = firstBeat; b <= lastBeat; b += 1) {
        const y = hitLineY - (b - sim.currentBeat) * pxPerBeat;
        if (y < topHudH || y > hitLineY) continue;
        ctx.strokeStyle = b % 4 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.05)';
        ctx.lineWidth = b % 4 === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Compute upcoming Guide Glow keys (notes arriving within next 0.75 beats)
      const upcomingKeys = new Map<number, string>();
      for (const n of cfg.song.notes) {
        if (sim.judgedIds.has(n.id) || !isPlayerNote(n)) continue;
        const delta = n.startBeat - sim.currentBeat;
        if (delta >= -0.2 && delta <= 0.75) {
          upcomingKeys.set(n.midi, n.hand === 'right' ? cfg.accentColor : '#f97316');
        }
      }

      // Draw subtle vertical guide glow lanes for imminent keys
      for (const [midi, col] of upcomingKeys.entries()) {
        const rect = keyRectForMidi(midi);
        const laneGrad = ctx.createLinearGradient(0, hitLineY - 120, 0, hitLineY);
        laneGrad.addColorStop(0, 'transparent');
        laneGrad.addColorStop(1, `${col}33`);
        ctx.fillStyle = laneGrad;
        ctx.fillRect(rect.x, hitLineY - 120, rect.width, 120);
      }

      // Draw Light Beams on Hits
      for (const beam of sim.beams) {
        const age = (now - beam.createdAt) / 240;
        const alpha = Math.max(0, 1 - age);
        const beamGrad = ctx.createLinearGradient(0, topHudH, 0, hitLineY);
        beamGrad.addColorStop(0, 'transparent');
        beamGrad.addColorStop(1, beam.color);
        ctx.save();
        ctx.globalAlpha = alpha * 0.4;
        ctx.fillStyle = beamGrad;
        ctx.fillRect(beam.x, topHudH, beam.width, playAreaH);
        ctx.restore();
      }

      // Draw Falling Neon Note Bars with Note + PC Key Labels
      for (const n of cfg.song.notes) {
        const startY = hitLineY - (n.startBeat - sim.currentBeat) * pxPerBeat;
        const barH = Math.max(18, n.durationBeats * pxPerBeat - 3);
        const topY = startY - barH;
        if (startY < topHudH - 10 || topY > hitLineY + 12) continue;

        const rect = keyRectForMidi(n.midi);
        const isRight = n.hand === 'right';
        const isPlayer = isPlayerNote(n);
        const isWaiting = sim.waitingForNotes.has(n.midi) && !sim.judgedIds.has(n.id);
        const judged = sim.judgedIds.has(n.id);

        const baseColor = isOverdrive && isPlayer
          ? '#facc15'
          : isRight
            ? cfg.accentColor
            : '#f97316';

        const rx = rect.x + 2;
        const rw = Math.max(8, rect.width - 4);
        const clampedTop = Math.max(topHudH, topY);
        const clampedH = Math.max(6, Math.min(hitLineY, startY) - clampedTop);

        ctx.save();
        ctx.globalAlpha = !isPlayer ? 0.32 : judged ? 0.35 : 0.96;

        // Glossy vertical neon bar gradient
        const noteGrad = ctx.createLinearGradient(rx, clampedTop, rx + rw, clampedTop + clampedH);
        noteGrad.addColorStop(0, '#ffffff');
        noteGrad.addColorStop(0.18, baseColor);
        noteGrad.addColorStop(1, baseColor);
        ctx.fillStyle = noteGrad;
        ctx.shadowColor = isWaiting ? '#facc15' : baseColor;
        ctx.shadowBlur = isWaiting ? 18 : isPlayer ? 10 : 0;

        ctx.beginPath();
        ctx.roundRect(rx, clampedTop, rw, clampedH, 6);
        ctx.fill();

        if (isWaiting) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        ctx.shadowBlur = 0;

        // Crisp readable label + finger number badge (1-5) inside falling bar
        if (isPlayer && rw >= 18 && clampedH >= 16) {
          const pcKey = cfg.virtualMidiEnabled
            ? getPcKeyForMidi(n.midi, cfg.virtualOctave)
            : null;
          const noteLabel = pcKey ?? NOTE_NAMES[((n.midi % 12) + 12) % 12] ?? '';
          const bottomY = Math.min(hitLineY - 5, clampedTop + clampedH - 5);

          if (n.finger && clampedH >= 32 && rw >= 22) {
            // Circular finger-number badge at top of note bar (Simply Piano / Duolingo style)
            const badgeY = clampedTop + 12;
            ctx.fillStyle = '#09090b';
            ctx.beginPath();
            ctx.arc(rx + rw / 2, badgeY, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(String(n.finger), rx + rw / 2, badgeY + 3.5);
          }

          ctx.fillStyle = '#09090b';
          ctx.font = `900 ${rw >= 28 ? 12 : 10}px sans-serif`;
          ctx.textAlign = 'center';
          const textStr =
            n.finger && clampedH < 32 ? `${n.finger}:${noteLabel}` : noteLabel;
          ctx.fillText(textStr, rx + rw / 2, bottomY);
        }
        ctx.restore();
      }

      // Flowkey / Duolingo pulsing pointer bubble right above waiting key(s) in Wait Mode
      if (sim.waitingForNotes.size > 0) {
        const pulse = Math.sin(now / 160) * 5;
        for (const waitMidi of sim.waitingForNotes) {
          const rect = keyRectForMidi(waitMidi);
          const cx = Math.max(54, Math.min(w - 54, rect.x + rect.width / 2));
          const waitingNoteObj = cfg.song.notes.find(
            (n) =>
              n.midi === waitMidi &&
              !sim.judgedIds.has(n.id) &&
              Math.abs(n.startBeat - sim.currentBeat) <= 0.35
          );
          const pcKey = cfg.virtualMidiEnabled
            ? getPcKeyForMidi(waitMidi, cfg.virtualOctave)
            : null;
          const fingerPart = waitingNoteObj?.finger ? ` • P${waitingNoteObj.finger}` : '';
          const pcPart = pcKey ? ` [${pcKey}]` : '';
          const promptText = `${formatMidiNote(waitMidi)}${fingerPart}${pcPart}`;

          const pillW = Math.max(76, promptText.length * 7.5 + 18);
          const pillH = 26;
          const pillY = hitLineY - 52 + pulse;

          ctx.save();
          ctx.fillStyle = '#facc15';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.roundRect(cx - pillW / 2, pillY, pillW, pillH, 9);
          ctx.fill();
          // Downward pointer triangle
          ctx.beginPath();
          ctx.moveTo(cx - 7, pillY + pillH - 1);
          ctx.lineTo(cx + 7, pillY + pillH - 1);
          ctx.lineTo(cx, pillY + pillH + 9);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;

          ctx.fillStyle = '#09090b';
          ctx.font = '900 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(promptText, cx, pillY + 17);
          ctx.restore();
        }
      }

      // Glowing Arcade Hit Line
      const hitLineColor = sim.waitingForNotes.size > 0
        ? '#facc15'
        : isOverdrive
          ? '#facc15'
          : cfg.accentColor;
      ctx.save();
      ctx.strokeStyle = hitLineColor;
      ctx.lineWidth = 4;
      ctx.shadowColor = hitLineColor;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, hitLineY);
      ctx.lineTo(w, hitLineY);
      ctx.stroke();
      ctx.restore();

      // Draw Particles
      for (const pt of sim.particles) {
        const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // --- DRAW BOTTOM CALIBRATED 3D KEYBOARD (Layer 1: Whites, Layer 2: Opaque Blacks) ---
      for (let i = 0; i < whiteList.length; i += 1) {
        const m = whiteList[i]!;
        const x = i * whiteW;
        const active = sim.activeKeys.has(m);
        const waiting = sim.waitingForNotes.has(m);
        const upcomingColor = upcomingKeys.get(m);

        if (active) {
          ctx.fillStyle = cfg.accentColor;
        } else if (waiting) {
          ctx.fillStyle = '#fef08a';
        } else if (upcomingColor) {
          const g = ctx.createLinearGradient(0, hitLineY, 0, h);
          g.addColorStop(0, upcomingColor);
          g.addColorStop(0.38, '#f8fafc');
          g.addColorStop(1, '#cbd5e1');
          ctx.fillStyle = g;
        } else {
          const g = ctx.createLinearGradient(0, hitLineY, 0, h);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.8, '#e2e8f0');
          g.addColorStop(1, '#cbd5e1');
          ctx.fillStyle = g;
        }

        ctx.fillRect(x, hitLineY, whiteW - 1, keyHeight);
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, hitLineY, whiteW - 1, keyHeight);

        // Labels on bottom of white keys (Note + PC Key)
        if (whiteW >= 18) {
          const pcKey = cfg.virtualMidiEnabled
            ? getPcKeyForMidi(m, cfg.virtualOctave)
            : null;
          ctx.textAlign = 'center';
          if (pcKey && whiteW >= 22) {
            // Pill badge for PC shortcut key
            ctx.fillStyle = active ? '#09090b' : '#0f172a';
            ctx.beginPath();
            ctx.roundRect(x + whiteW / 2 - 10, h - 38, 20, 16, 4);
            ctx.fill();
            ctx.fillStyle = active ? '#ffffff' : '#22d3ee';
            ctx.font = 'bold 10px monospace';
            ctx.fillText(pcKey, x + whiteW / 2, h - 26);
          }
          ctx.fillStyle = active ? '#09090b' : '#475569';
          ctx.font = `bold ${whiteW >= 28 ? 10 : 8}px sans-serif`;
          ctx.fillText(formatMidiNote(m), x + whiteW / 2, h - 8);
        }
      }

      // Layer 2: Solid Opaque Black Keys (zero white-line bleed-through)
      for (let m = range.min; m <= range.max; m += 1) {
        if (!isBlackKey(m)) continue;
        const rect = keyRectForMidi(m);
        const bh = keyHeight * 0.6;
        const active = sim.activeKeys.has(m);
        const waiting = sim.waitingForNotes.has(m);
        const upcomingColor = upcomingKeys.get(m);

        // Solid dark base first so nothing underneath can show through
        ctx.fillStyle = '#09090b';
        ctx.fillRect(rect.x, hitLineY, rect.width, bh);

        if (active) {
          const g = ctx.createLinearGradient(0, hitLineY, 0, hitLineY + bh);
          g.addColorStop(0, '#fb7185');
          g.addColorStop(1, '#be123c');
          ctx.fillStyle = g;
        } else if (waiting) {
          ctx.fillStyle = '#facc15';
        } else if (upcomingColor) {
          const g = ctx.createLinearGradient(0, hitLineY, 0, hitLineY + bh);
          g.addColorStop(0, upcomingColor);
          g.addColorStop(0.45, '#27272a');
          g.addColorStop(1, '#09090b');
          ctx.fillStyle = g;
        } else {
          const g = ctx.createLinearGradient(0, hitLineY, 0, hitLineY + bh);
          g.addColorStop(0, '#3f3f46');
          g.addColorStop(0.75, '#18181b');
          g.addColorStop(1, '#09090b');
          ctx.fillStyle = g;
        }

        ctx.beginPath();
        ctx.roundRect(rect.x, hitLineY, rect.width, bh, [0, 0, 5, 5]);
        ctx.fill();
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // PC shortcut key on black keys
        const pcKey = cfg.virtualMidiEnabled
          ? getPcKeyForMidi(m, cfg.virtualOctave)
          : null;
        if (pcKey && rect.width >= 16) {
          ctx.fillStyle = active || waiting ? '#09090b' : '#e4e4e7';
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(pcKey, rect.x + rect.width / 2, hitLineY + bh - 8);
        }
      }

      // --- FLOATING HIT POPUPS ---
      sim.popups = sim.popups.filter((p) => now - p.createdAt < 720);
      for (const p of sim.popups) {
        const age = (now - p.createdAt) / 720;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - age * age);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.font = '900 22px sans-serif';
        ctx.textAlign = 'center';
        const py = hitLineY - 26 - age * 48;
        ctx.fillText(p.label, p.x * w, py);
        if (p.subLabel) {
          ctx.font = '800 13px monospace';
          ctx.fillStyle = '#ffffff';
          ctx.fillText(p.subLabel, p.x * w, py + 17);
        }
        ctx.restore();
      }

      // --- 3 - 2 - 1 - GO! COUNTDOWN OVERLAY (Challenge / Arcade mode only) ---
      if (cfg.playing && !cfg.waitMode && !cfg.demoListenMode && sim.currentBeat < 0 && sim.currentBeat >= -4) {
        const step = Math.ceil(-sim.currentBeat); // 4->3->2->1
        const label = step >= 2 ? String(step - 1) : 'GO!';
        const frac = ((-sim.currentBeat) % 1 + 1) % 1;
        const scale = 1 + (1 - frac) * 0.35;
        ctx.save();
        ctx.translate(w / 2, topHudH + playAreaH * 0.42);
        ctx.scale(scale, scale);
        ctx.font = '900 64px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = label === 'GO!' ? '#4ade80' : '#facc15';
        ctx.shadowColor = label === 'GO!' ? '#4ade80' : '#facc15';
        ctx.shadowBlur = 24;
        ctx.fillText(label, 0, 0);
        ctx.restore();
      }

      // --- TOP ARCADE HUD BAR (Progress + Live 1-3 Stars + Score + Combo Multiplier + Fever) ---
      ctx.fillStyle = 'rgba(9, 10, 16, 0.92)';
      ctx.fillRect(0, 0, w, topHudH);
      ctx.strokeStyle = isOverdrive ? 'rgba(250, 204, 21, 0.55)' : 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, topHudH);
      ctx.lineTo(w, topHudH);
      ctx.stroke();

      // Song Progress Bar (left)
      const progress = Math.max(0, Math.min(1, sim.currentBeat / Math.max(1, cfg.song.totalBeats)));
      const barX = 16;
      const barY = 17;
      const barW = 240;
      const barH = 10;
      ctx.fillStyle = '#27272a';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 5);
      ctx.fill();
      ctx.fillStyle = isOverdrive ? '#facc15' : cfg.accentColor;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(6, barW * progress), barH, 5);
      ctx.fill();

      // Live Accuracy & 3 Golden Stars
      const totalJudged = sim.perfect + sim.great + sim.good + sim.miss;
      const hitTotal = sim.perfect + sim.great + sim.good;
      const liveAcc = totalJudged > 0 ? Math.round((hitTotal / totalJudged) * 100) : 100;
      const earnedStars = totalJudged === 0 ? 0 : liveAcc >= 90 ? 3 : liveAcc >= 75 ? 2 : liveAcc >= 50 ? 1 : 0;

      ctx.font = '900 18px sans-serif';
      ctx.textAlign = 'left';
      for (let s = 0; s < 3; s += 1) {
        ctx.fillStyle = s < earnedStars ? '#facc15' : '#3f3f46';
        ctx.fillText('★', barX + barW + 14 + s * 20, 28);
      }
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = '#a1a1aa';
      ctx.fillText(`${liveAcc}%`, barX + barW + 80, 26);

      // Multiplier + Overdrive Fever Bar (center-right)
      const multColor =
        mult >= 4 ? '#facc15' : mult === 3 ? '#c084fc' : mult === 2 ? '#4ade80' : '#94a3b8';
      const multX = w - 410;
      ctx.fillStyle = `${multColor}26`;
      ctx.beginPath();
      ctx.roundRect(multX, 8, 128, 28, 8);
      ctx.fill();
      ctx.strokeStyle = multColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = multColor;
      ctx.font = '900 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(isOverdrive ? 'x4 OVERDRIVE!' : `MULTI x${mult}`, multX + 64, 27);

      // Score & Combo (far right)
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 16px monospace';
      ctx.fillText(`${Math.round(sim.score).toLocaleString()} PTS`, w - 125, 28);
      ctx.fillStyle = sim.combo >= 5 ? '#facc15' : cfg.accentColor;
      ctx.font = '900 14px monospace';
      ctx.fillText(`COMBO ${sim.combo}`, w - 16, 27);
      ctx.textAlign = 'left';

      // Subtle celebration flash when leveling up multiplier
      if (sim.screenFlash > 0) {
        ctx.fillStyle = `rgba(250, 204, 21, ${sim.screenFlash * 0.16})`;
        ctx.fillRect(0, topHudH, w, playAreaH);
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [playAuxNote, triggerDrumPadKind]);

  // Allow clicking & sliding directly on the Canvas bottom piano keys (black keys hit-tested first!)
  const pointerNoteRef = useRef<number | null>(null);
  const pointerDownRef = useRef(false);

  const resolveCanvasKeyAt = (clientX: number, clientY: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    const keyHeight = 104;
    const hitLineY = canvas.height - keyHeight;
    if (y < hitLineY) return null;

    const range = getCalibRange(keyboardSize, song, handMode);
    const whiteList: number[] = [];
    for (let m = range.min; m <= range.max; m += 1) {
      if (!isBlackKey(m)) whiteList.push(m);
    }
    const whiteW = canvas.width / Math.max(1, whiteList.length);

    // 1. Check black keys first (top 60% of keyboard height)
    if (y <= hitLineY + keyHeight * 0.6) {
      const bw = whiteW * 0.62;
      for (let m = range.min; m <= range.max; m += 1) {
        if (!isBlackKey(m)) continue;
        const prevWhiteIdx = whiteList.indexOf(m - 1);
        const bx = (Math.max(0, prevWhiteIdx) + 1) * whiteW - bw / 2;
        if (x >= bx && x <= bx + bw) {
          return m;
        }
      }
    }

    // 2. Fallback to white keys
    const idx = Math.min(whiteList.length - 1, Math.max(0, Math.floor(x / whiteW)));
    return whiteList[idx] ?? null;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointerDownRef.current = true;
    const note = resolveCanvasKeyAt(e.clientX, e.clientY);
    if (note !== null) {
      if (pointerNoteRef.current !== null && pointerNoteRef.current !== note) {
        noteOff(pointerNoteRef.current);
      }
      pointerNoteRef.current = note;
      void noteOn(note, 108);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointerDownRef.current) return;
    const note = resolveCanvasKeyAt(e.clientX, e.clientY);
    if (note !== pointerNoteRef.current) {
      if (pointerNoteRef.current !== null) {
        noteOff(pointerNoteRef.current);
      }
      pointerNoteRef.current = note;
      if (note !== null) {
        void noteOn(note, 108);
      }
    }
  };

  const handleCanvasPointerUp = () => {
    pointerDownRef.current = false;
    if (pointerNoteRef.current !== null) {
      noteOff(pointerNoteRef.current);
      pointerNoteRef.current = null;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={1200}
      height={460}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      onPointerLeave={handleCanvasPointerUp}
      onPointerCancel={handleCanvasPointerUp}
      className="w-full cursor-pointer select-none rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl"
    />
  );
}
