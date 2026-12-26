import { CheckCircle2, Cpu, FlaskConical, Play, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ACADEMY_MISSIONS } from '../../core/gamification/gamificationEngine';
import type { MidiNormalizedEvent } from '../../core/midi/types';
import { ACCENT_THEMES, useProfileStore } from '../../store/useProfileStore';
import { useStudioStore } from '../../store/useStudioStore';

export function MidiAcademyPanel() {
  const { t } = useTranslation();
  const [activeMissionId, setActiveMissionId] = useState<string>(ACADEMY_MISSIONS[0]!.id);
  const [progress, setProgress] = useState(0); // 0..100
  const [subState, setSubState] = useState({
    softHits: 0,
    loudHits: 0,
    bendUp: false,
    bendDown: false,
    modLow: false,
    modHigh: false,
    lowHit: false,
    highHit: false,
    leaps: 0,
    padHits: 0,
  });

  const snap = useStudioStore((s) => s.snapshot);
  const subscribeMidiEvents = useStudioStore((s) => s.subscribeMidiEvents);
  const completeAcademyMission = useStudioStore((s) => s.completeAcademyMission);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);
  const noteOn = useStudioStore((s) => s.noteOn);
  const noteOff = useStudioStore((s) => s.noteOff);
  const padTrigger = useStudioStore((s) => s.padTrigger);
  const setPitchBend = useStudioStore((s) => s.setPitchBend);
  const setModWheel = useStudioStore((s) => s.setModWheel);

  const activeProfile = useProfileStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!
  );
  const theme = ACCENT_THEMES[activeProfile.accent];
  const completedIds = snap.gamification.completedMissionIds;

  const activeMission =
    ACADEMY_MISSIONS.find((m) => m.id === activeMissionId) ?? ACADEMY_MISSIONS[0]!;

  // Reset live trackers when switching active mission
  useEffect(() => {
    setProgress(completedIds.includes(activeMissionId) ? 100 : 0);
    setSubState({
      softHits: 0,
      loudHits: 0,
      bendUp: false,
      bendDown: false,
      modLow: false,
      modHigh: false,
      lowHit: false,
      highHit: false,
      leaps: 0,
      padHits: 0,
    });
  }, [activeMissionId, completedIds]);

  // Live evaluation for Hardware Missions via direct MIDI event stream
  useEffect(() => {
    if (activeMission.kind !== 'hardware') return;
    if (completedIds.includes(activeMission.id)) return;

    const unsub = subscribeMidiEvents((ev: MidiNormalizedEvent) => {
      setSubState((prev) => {
        const next = { ...prev };
        let pct = 0;

        if (activeMission.id === 'hw-grunge-dynamics' && ev.type === 'noteOn') {
          if (ev.velocity < 0.45) next.softHits = Math.min(3, prev.softHits + 1);
          if (ev.velocity >= 0.78) next.loudHits = Math.min(3, prev.loudHits + 1);
          pct = Math.round(((next.softHits + next.loudHits) / 6) * 100);
        } else if (activeMission.id === 'hw-pitch-bend' && ev.type === 'pitchBend') {
          if (ev.value >= 0.65) next.bendUp = true;
          if (ev.value <= -0.65) next.bendDown = true;
          pct = (next.bendUp ? 50 : 0) + (next.bendDown ? 50 : 0);
        } else if (activeMission.id === 'hw-mod-filter' && ev.type === 'cc') {
          if (ev.value <= 0.2) next.modLow = true;
          if (ev.value >= 0.8) next.modHigh = true;
          pct = (next.modLow ? 50 : 0) + (next.modHigh ? 50 : 0);
        } else if (activeMission.id === 'hw-octave-leap' && ev.type === 'noteOn') {
          if (ev.note < 48) {
            next.lowHit = true;
            if (prev.highHit) {
              next.leaps = Math.min(4, prev.leaps + 1);
              next.highHit = false;
            }
          } else if (ev.note >= 72) {
            next.highHit = true;
            if (prev.lowHit) {
              next.leaps = Math.min(4, prev.leaps + 1);
              next.lowHit = false;
            }
          }
          pct = Math.round((next.leaps / 4) * 100);
        } else if (activeMission.id === 'hw-finger-drums' && ev.type === 'pad' && ev.pressed) {
          next.padHits = Math.min(8, prev.padHits + 1);
          pct = Math.round((next.padHits / 8) * 100);
        } else {
          return prev;
        }

        setProgress(pct);
        if (pct >= 100) {
          void completeAcademyMission(activeMission.id);
        }
        return next;
      });
    });

    return unsub;
  }, [activeMission, completedIds, completeAcademyMission, subscribeMidiEvents]);

  // Live evaluation for Frankensound Missions
  useEffect(() => {
    if (activeMission.kind !== 'frankensound') return;
    if (completedIds.includes(activeMission.id)) {
      setProgress(100);
      return;
    }

    const p = snap.activeFrankenPatch;
    let pct = 0;

    if (activeMission.id === 'fs-chip8-boss') {
      if (p.chassis === 'chip-8') pct += 34;
      if (p.params.chip8.chipArpChord !== 'off') pct += 33;
      if (p.params.common.drive >= 0.25) pct += 33;
    } else if (activeMission.id === 'fs-stitch-haunted') {
      if (p.chassis === 'stitch') pct += 25;
      if (p.params.stitch.layerASource === 'haunted-music-box') pct += 25;
      if (p.params.stitch.layerBType === 'fuzz-saw') pct += 25;
      if (p.params.common.drive >= 0.45) pct += 25;
    } else if (activeMission.id === 'fs-ambient-voxel') {
      if (p.params.common.reverb >= 0.6) pct += 50;
      if (p.params.common.release >= 0.55) pct += 50;
    }

    setProgress(pct);
    if (pct >= 100) {
      void completeAcademyMission(activeMission.id);
    }
  }, [activeMission, completedIds, completeAcademyMission, snap.activeFrankenPatch]);

  const triggerQuickNote = (note: number, vel: number) => {
    void noteOn(note, vel);
    window.setTimeout(() => noteOff(note), 220);
  };

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
      {/* Mission Cards List */}
      <div className="space-y-2 lg:col-span-5">
        {ACADEMY_MISSIONS.map((m) => {
          const done = completedIds.includes(m.id);
          const selected = m.id === activeMission.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMissionId(m.id)}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                selected
                  ? 'border-cyan-400/70 bg-zinc-800/90'
                  : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {m.kind === 'hardware' ? (
                    <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                  ) : (
                    <FlaskConical className="h-3.5 w-3.5 text-fuchsia-400" />
                  )}
                  <span className="truncate text-xs font-bold text-zinc-100">{t(m.titleKey)}</span>
                </div>
                <div className="mt-0.5 text-[10px] text-zinc-400">
                  +{m.xpReward} XP • {t(`gamification.branches.${m.branch}`)}
                </div>
              </div>
              {done ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <Play className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              )}
            </button>
          );
        })}
      </div>

      {/* Active Mission Interactive Arena */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5 lg:col-span-7">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${theme.badgeClass}`}>
              <Sparkles className="h-3 w-3" />
              {t(`academy.kinds.${activeMission.kind}`)} • +{activeMission.xpReward} XP
            </span>
            {completedIds.includes(activeMission.id) && (
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-black text-emerald-300">
                {t('academy.completed')}
              </span>
            )}
          </div>

          <h3 className="mt-3 text-xl font-black text-white">{t(activeMission.titleKey)}</h3>
          <p className="mt-1.5 text-sm text-zinc-300">{t(activeMission.descKey)}</p>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="mb-1 flex justify-between text-xs font-bold">
              <span className="text-zinc-400">{t('academy.progress')}</span>
              <span style={{ color: theme.hex }}>{progress}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-zinc-950">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{ width: `${progress}%`, backgroundColor: theme.hex }}
              />
            </div>
          </div>
        </div>

        {/* Interactive Hardware-Free Test Controls so 100% of missions work offline without MIDI hardware */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            {t('academy.practicePad')}
          </div>

          {activeMission.kind === 'frankensound' ? (
            <button
              type="button"
              onClick={() => setActiveSection('frankensound')}
              className={`rounded-xl px-4 py-2 text-xs font-black uppercase ${theme.buttonClass}`}
            >
              {t('academy.openFrankensound')}
            </button>
          ) : activeMission.id === 'hw-grunge-dynamics' ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => triggerQuickNote(52, 42)}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
              >
                {t('academy.softHit')} ({subState.softHits}/3)
              </button>
              <button
                type="button"
                onClick={() => triggerQuickNote(52, 118)}
                className="rounded-lg border border-rose-500/50 bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/30"
              >
                {t('academy.loudHit')} ({subState.loudHits}/3)
              </button>
            </div>
          ) : activeMission.id === 'hw-pitch-bend' ? (
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={snap.pitchBend}
                onChange={(e) => setPitchBend(Number(e.target.value))}
                onPointerUp={() => setPitchBend(0)}
                className="w-52 accent-cyan-400"
              />
              <span className="font-mono text-xs text-zinc-300">{snap.pitchBend.toFixed(2)}</span>
            </div>
          ) : activeMission.id === 'hw-mod-filter' ? (
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={snap.modWheel}
                onChange={(e) => setModWheel(Number(e.target.value))}
                className="w-52 accent-purple-400"
              />
              <span className="font-mono text-xs text-zinc-300">
                {Math.round(snap.modWheel * 100)}%
              </span>
            </div>
          ) : activeMission.id === 'hw-octave-leap' ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => triggerQuickNote(40, 100)}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-200"
              >
                E2 (Low)
              </button>
              <button
                type="button"
                onClick={() => triggerQuickNote(76, 100)}
                className="rounded-lg border border-cyan-500/50 bg-cyan-500/20 px-3 py-2 text-xs font-bold text-cyan-200"
              >
                E5 (High)
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((col) => (
                <button
                  key={col}
                  type="button"
                  onPointerDown={() => void padTrigger(0, col, true)}
                  onPointerUp={() => void padTrigger(0, col, false)}
                  className="rounded-lg border border-cyan-500/40 bg-zinc-900 py-3 text-xs font-black text-cyan-300 hover:bg-cyan-500/20"
                >
                  PAD {col + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
