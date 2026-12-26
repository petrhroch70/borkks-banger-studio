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
export type KeyboardCalibSize = 25 | 61 | 88;

interface FallingNotesCanvasProps {
  song: LearnSong;
  playing: boolean;
  speedPercent: number; // 40..120
  handMode: LearnHandMode;
  waitMode: boolean;
  loopEnabled: boolean;
  loopStartBeat: number;
  loopEndBeat: number;
  keyboardSize: KeyboardCalibSize;
  resetToken: number;
  accentColor: string;
  onMeasureChange: (beat: number) => void;
  onComplete: (result: LearnSessionResult) => void;
}

interface FloatingJudgement {
  label: string;
  color: string;
  x: number;
  createdAt: number;
}

function getCalibRange(size: KeyboardCalibSize): { min: number; max: number } {
  if (size === 25) return { min: 48, max: 72 }; // C3..C5
  if (size === 88) return { min: 21, max: 108 }; // A0..C8
  return { min: 36, max: 96 }; // 61 keys: C2..C7
}

function isBlackKey(midi: number): boolean {
  const m = ((midi % 12) + 12) % 12;
  return m === 1 || m === 3 || m === 6 || m === 8 || m === 10;
}

const GRADE_STYLE: Readonly<Record<HitGrade, { label: string; color: string }>> = {
  perfect: { label: 'PERFECT!', color: '#22d3ee' },
  great: { label: 'GREAT', color: '#4ade80' },
  good: { label: 'GOOD', color: '#facc15' },
  miss: { label: 'MISS', color: '#f43f5e' },
};

/**
 * Pure 60 FPS HTML5 Canvas Falling Notes engine.
 * Runs completely outside React render loop using refs + direct MIDI subscription.
 */
export function FallingNotesCanvas({
  song,
  playing,
  speedPercent,
  handMode,
  waitMode,
  loopEnabled,
  loopStartBeat,
  loopEndBeat,
  keyboardSize,
  resetToken,
  accentColor,
  onMeasureChange,
  onComplete,
}: FallingNotesCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const subscribeMidiEvents = useStudioStore((s) => s.subscribeMidiEvents);
  const playAuxNote = useStudioStore((s) => s.playAuxNote);
  const noteOn = useStudioStore((s) => s.noteOn);
  const noteOff = useStudioStore((s) => s.noteOff);

  const propsRef = useRef({
    song,
    playing,
    speedPercent,
    handMode,
    waitMode,
    loopEnabled,
    loopStartBeat,
    loopEndBeat,
    keyboardSize,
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
    loopEnabled,
    loopStartBeat,
    loopEndBeat,
    keyboardSize,
    accentColor,
    onMeasureChange,
    onComplete,
  };

  // Mutable simulation state kept in ref for 0-allocation 60 FPS loop
  const simRef = useRef({
    currentBeat: -2, // 2-beat lead-in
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
    sim.currentBeat = propsRef.current.loopEnabled ? propsRef.current.loopStartBeat : -2;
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

  // Direct MIDI subscription for hit grading & Wait Mode release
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
      if (!cfg.playing || sim.finished) return;

      const effectiveBpm = cfg.song.bpm * (cfg.speedPercent / 100);
      const secPerBeat = 60 / Math.max(30, effectiveBpm);
      const hitWindowBeats = 0.25 / secPerBeat;

      // Find closest unjudged matching note for the active hand(s)
      let bestNote: SongNoteEvent | null = null;
      let bestDeltaBeats = Infinity;

      for (const n of cfg.song.notes) {
        if (sim.judgedIds.has(n.id)) continue;
        if (!isPlayerNote(n, cfg.handMode)) continue;
        if (n.midi !== event.note) continue;
        const delta = Math.abs(n.startBeat - sim.currentBeat);
        if (delta <= Math.max(0.45, hitWindowBeats) && delta < bestDeltaBeats) {
          bestDeltaBeats = delta;
          bestNote = n;
        }
      }

      if (bestNote) {
        sim.judgedIds.add(bestNote.id);
        sim.waitingForNotes.delete(bestNote.midi);
        const absDeltaSec = bestDeltaBeats * secPerBeat;
        const grade: HitGrade = cfg.waitMode && absDeltaSec <= 0.16 ? 'perfect' : gradeTimingDelta(absDeltaSec);
        const pts = scoreForGrade(grade);
        sim.score += pts * (1 + Math.min(4, Math.floor(sim.combo / 10)) * 0.25);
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

        const secBucket = sim.sectionStats[bestNote.section];
        secBucket.total += 1;
        if (grade !== 'miss') secBucket.hits += 1;

        const range = getCalibRange(cfg.keyboardSize);
        const normX = (bestNote.midi - range.min) / Math.max(1, range.max - range.min);
        const style = GRADE_STYLE[grade];
        sim.popups.push({
          label: style.label,
          color: style.color,
          x: Math.max(0.08, Math.min(0.92, normX)),
          createdAt: performance.now(),
        });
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
      const keyHeight = 82;
      const hitLineY = h - keyHeight;
      const beatsVisible = 6.5;
      const pxPerBeat = hitLineY / beatsVisible;

      const effectiveBpm = cfg.song.bpm * (cfg.speedPercent / 100);
      const beatsPerSec = effectiveBpm / 60;
      const isPlayerNote = (n: SongNoteEvent) => cfg.handMode === 'both' || n.hand === cfg.handMode;

      // Advance simulation if playing
      if (cfg.playing && !sim.finished) {
        let shouldWait = false;
        sim.waitingForNotes.clear();

        if (cfg.waitMode) {
          for (const n of cfg.song.notes) {
            if (sim.judgedIds.has(n.id)) continue;
            if (!isPlayerNote(n)) continue;
            if (n.startBeat <= sim.currentBeat + 0.04 && n.startBeat >= sim.currentBeat - 0.6) {
              shouldWait = true;
              sim.waitingForNotes.add(n.midi);
            }
          }
        }

        if (!shouldWait) {
          sim.currentBeat += dtSec * beatsPerSec;
        }

        // Auto-play accompaniment hand when practicing single hand
        if (cfg.handMode !== 'both') {
          for (const n of cfg.song.notes) {
            if (isPlayerNote(n) || sim.auxPlayedIds.has(n.id)) continue;
            if (n.startBeat <= sim.currentBeat && n.startBeat >= sim.currentBeat - 0.25) {
              sim.auxPlayedIds.add(n.id);
              const durSec = n.durationBeats / Math.max(0.5, beatsPerSec);
              playAuxNote(n.midi, durSec, n.velocity * 0.72);
            }
          }
        }

        // Mark missed notes once past miss window (when not in Wait Mode)
        if (!cfg.waitMode) {
          const missThresholdBeats = 0.26 * beatsPerSec;
          for (const n of cfg.song.notes) {
            if (sim.judgedIds.has(n.id) || !isPlayerNote(n)) continue;
            if (sim.currentBeat - n.startBeat > Math.max(0.38, missThresholdBeats)) {
              sim.judgedIds.add(n.id);
              sim.miss += 1;
              sim.combo = 0;
              sim.sectionStats[n.section].total += 1;
              sim.popups.push({
                label: 'MISS',
                color: '#f43f5e',
                x: 0.5,
                createdAt: now,
              });
            }
          }
        }

        // Handle A-B Loop
        if (cfg.loopEnabled && cfg.loopEndBeat > cfg.loopStartBeat) {
          if (sim.currentBeat >= cfg.loopEndBeat) {
            sim.currentBeat = cfg.loopStartBeat;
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

      // --- RENDER CANVAS ---
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, w, h);

      const range = getCalibRange(cfg.keyboardSize);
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

      // Beat grid lines
      const firstBeat = Math.floor(sim.currentBeat);
      const lastBeat = Math.ceil(sim.currentBeat + beatsVisible);
      for (let b = firstBeat; b <= lastBeat; b += 1) {
        const y = hitLineY - (b - sim.currentBeat) * pxPerBeat;
        if (y < 0 || y > hitLineY) continue;
        ctx.strokeStyle = b % 4 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)';
        ctx.lineWidth = b % 4 === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Draw Falling Note Bars
      for (const n of cfg.song.notes) {
        const startY = hitLineY - (n.startBeat - sim.currentBeat) * pxPerBeat;
        const barH = Math.max(10, n.durationBeats * pxPerBeat - 2);
        const topY = startY - barH;
        if (startY < -20 || topY > hitLineY + 10) continue;

        const rect = keyRectForMidi(n.midi);
        const isRight = n.hand === 'right';
        const isWaiting = sim.waitingForNotes.has(n.midi) && !sim.judgedIds.has(n.id);
        const judged = sim.judgedIds.has(n.id);

        const baseColor = isRight ? cfg.accentColor : '#f97316';
        ctx.fillStyle = judged ? `${baseColor}55` : baseColor;
        ctx.shadowColor = isWaiting ? '#facc15' : baseColor;
        ctx.shadowBlur = isWaiting ? 16 : 6;

        const rx = rect.x + 1.5;
        const rw = Math.max(4, rect.width - 3);
        ctx.beginPath();
        ctx.roundRect(rx, topY, rw, barH, 4);
        ctx.fill();

        if (isWaiting) {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      }

      // Glowing Hit Line
      ctx.strokeStyle = sim.waitingForNotes.size > 0 ? '#facc15' : cfg.accentColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, hitLineY);
      ctx.lineTo(w, hitLineY);
      ctx.stroke();

      // Draw Bottom Calibrated Keyboard
      for (let i = 0; i < whiteList.length; i += 1) {
        const m = whiteList[i]!;
        const active = sim.activeKeys.has(m);
        const waiting = sim.waitingForNotes.has(m);
        ctx.fillStyle = active ? cfg.accentColor : waiting ? '#fef08a' : '#f4f4f5';
        ctx.fillRect(i * whiteW, hitLineY, whiteW - 1, keyHeight);
        ctx.strokeStyle = '#27272a';
        ctx.lineWidth = 1;
        ctx.strokeRect(i * whiteW, hitLineY, whiteW - 1, keyHeight);
      }
      for (let m = range.min; m <= range.max; m += 1) {
        if (!isBlackKey(m)) continue;
        const rect = keyRectForMidi(m);
        const active = sim.activeKeys.has(m);
        const waiting = sim.waitingForNotes.has(m);
        ctx.fillStyle = active ? '#f43f5e' : waiting ? '#facc15' : '#18181b';
        ctx.fillRect(rect.x, hitLineY, rect.width, keyHeight * 0.62);
      }

      // Floating Hit Judgements + Live HUD Overlay (Zero React Rerenders!)
      sim.popups = sim.popups.filter((p) => now - p.createdAt < 650);
      for (const p of sim.popups) {
        const age = (now - p.createdAt) / 650;
        ctx.globalAlpha = Math.max(0, 1 - age);
        ctx.fillStyle = p.color;
        ctx.font = '900 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.label, p.x * w, hitLineY - 24 - age * 42);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';

      // Compact Score / Combo HUD inside Canvas top-right
      ctx.fillStyle = 'rgba(9,9,11,0.72)';
      ctx.fillRect(w - 235, 10, 222, 46);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.strokeRect(w - 235, 10, 222, 46);
      ctx.fillStyle = '#e4e4e7';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(`SCORE ${Math.round(sim.score)}`, w - 222, 30);
      ctx.fillStyle = sim.combo >= 10 ? '#facc15' : cfg.accentColor;
      ctx.fillText(`COMBO x${sim.combo}`, w - 222, 48);

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [playAuxNote]);

  // Allow clicking directly on the Canvas bottom piano keys (black keys hit-tested first!)
  const pointerNoteRef = useRef<number | null>(null);

  const resolveCanvasKeyAt = (clientX: number, clientY: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    const keyHeight = 82;
    const hitLineY = canvas.height - keyHeight;
    if (y < hitLineY) return null;

    const range = getCalibRange(keyboardSize);
    const whiteList: number[] = [];
    for (let m = range.min; m <= range.max; m += 1) {
      if (!isBlackKey(m)) whiteList.push(m);
    }
    const whiteW = canvas.width / Math.max(1, whiteList.length);

    // 1. Check black keys first (top 62% of keyboard height)
    if (y <= hitLineY + keyHeight * 0.62) {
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
    const note = resolveCanvasKeyAt(e.clientX, e.clientY);
    if (note !== null) {
      if (pointerNoteRef.current !== null && pointerNoteRef.current !== note) {
        noteOff(pointerNoteRef.current);
      }
      pointerNoteRef.current = note;
      void noteOn(note, 108);
    }
  };

  const handleCanvasPointerUp = () => {
    if (pointerNoteRef.current !== null) {
      noteOff(pointerNoteRef.current);
      pointerNoteRef.current = null;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={1200}
      height={390}
      onPointerDown={handleCanvasPointerDown}
      onPointerUp={handleCanvasPointerUp}
      onPointerLeave={handleCanvasPointerUp}
      onPointerCancel={handleCanvasPointerUp}
      className="w-full cursor-pointer rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl"
    />
  );
}
