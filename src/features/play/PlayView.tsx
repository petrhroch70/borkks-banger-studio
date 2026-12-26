import {
  Activity,
  ChevronDown,
  ChevronUp,
  Drum,
  Music2,
  Play,
  Power,
  Radio,
  Search,
  Sliders,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ONE_SHOT_FX_BANK } from '../../assets/sounds/oneShotFx';
import { detectChordName, isNoteInScale, SCALES } from '../../core/audio/musicTheory';
import type { FxModuleId, PresetGenreTag } from '../../core/audio/types';
import { ACCENT_THEMES, useProfileStore } from '../../store/useProfileStore';
import { useStudioStore, type KeyboardRangeMode } from '../../store/useStudioStore';
import { RotaryKnob } from '../../components/RotaryKnob';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const GENRE_FILTERS: ReadonlyArray<'all' | PresetGenreTag> = [
  'all',
  'Game OST',
  'Metal',
  'Nu-Metal',
  'Grunge',
  'Rock',
  'Punk',
  'Ambient',
  'Classic',
];

const FX_ORDER: readonly FxModuleId[] = ['filter', 'drive', 'delay', 'reverb'];
const FX_DEFAULTS: Readonly<Record<FxModuleId, { primary: number; secondary: number; color: string }>> = {
  filter: { primary: 0.92, secondary: 0.15, color: '#22d3ee' },
  drive: { primary: 0.45, secondary: 0.65, color: '#f97316' },
  delay: { primary: 0.28, secondary: 0.35, color: '#a855f7' },
  reverb: { primary: 0.22, secondary: 0.55, color: '#38bdf8' },
};

function isBlackKey(midiNote: number): boolean {
  const n = midiNote % 12;
  return n === 1 || n === 3 || n === 6 || n === 8 || n === 10;
}

function formatMidiNote(midiNote: number): string {
  const octave = Math.floor(midiNote / 12) - 1;
  return `${NOTE_NAMES[midiNote % 12] ?? 'C'}${octave}`;
}

export function PlayView() {
  const { t, i18n } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState<'all' | PresetGenreTag>('all');
  const [padStripMode, setPadStripMode] = useState<'pads' | 'oneshots'>('pads');

  const presets = useStudioStore((s) => s.presets);
  const jamLoops = useStudioStore((s) => s.jamLoops);
  const snap = useStudioStore((s) => s.snapshot);
  const showEnStudioTerms = useStudioStore((s) => s.showEnStudioTerms);
  const keyboardRange = useStudioStore((s) => s.keyboardRange);
  const selectedScale = useStudioStore((s) => s.selectedScale);
  const midiMonitorOpen = useStudioStore((s) => s.midiMonitorOpen);

  const selectPreset = useStudioStore((s) => s.selectPreset);
  const loadFrankenPatch = useStudioStore((s) => s.loadFrankenPatch);
  const setMasterVolume = useStudioStore((s) => s.setMasterVolume);
  const noteOn = useStudioStore((s) => s.noteOn);
  const noteOff = useStudioStore((s) => s.noteOff);
  const padTrigger = useStudioStore((s) => s.padTrigger);
  const triggerOneShotFx = useStudioStore((s) => s.triggerOneShotFx);
  const setPitchBend = useStudioStore((s) => s.setPitchBend);
  const setModWheel = useStudioStore((s) => s.setModWheel);
  const setFxEnabled = useStudioStore((s) => s.setFxEnabled);
  const setFxAmount = useStudioStore((s) => s.setFxAmount);
  const setFxSecondary = useStudioStore((s) => s.setFxSecondary);
  const toggleMidiLearn = useStudioStore((s) => s.toggleMidiLearn);
  const clearMidiLearnMapping = useStudioStore((s) => s.clearMidiLearnMapping);
  const clearMidiLog = useStudioStore((s) => s.clearMidiLog);
  const setJamLoop = useStudioStore((s) => s.setJamLoop);
  const setJamBpm = useStudioStore((s) => s.setJamBpm);
  const toggleJam = useStudioStore((s) => s.toggleJam);
  const setKeyboardRange = useStudioStore((s) => s.setKeyboardRange);
  const setSelectedScale = useStudioStore((s) => s.setSelectedScale);
  const setMidiMonitorOpen = useStudioStore((s) => s.setMidiMonitorOpen);

  const profiles = useProfileStore((s) => s.profiles);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0]!;
  const theme = ACCENT_THEMES[activeProfile.accent];

  const useEnTerms = i18n.language.startsWith('en') || showEnStudioTerms;
  const activePreset = presets.find((p) => p.id === snap.activePresetId) ?? presets[0]!;
  const activeNotesSet = useMemo(() => new Set(snap.activeNotes), [snap.activeNotes]);
  const detectedChord = useMemo(() => detectChordName(snap.activeNotes), [snap.activeNotes]);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return presets.filter((preset) => {
      if (genreFilter !== 'all' && !preset.tags.includes(genreFilter)) return false;
      if (!q) return true;
      const sub = t(preset.subtitleKey).toLowerCase();
      return preset.name.toLowerCase().includes(q) || sub.includes(q);
    });
  }, [presets, genreFilter, searchQuery, t]);

  // Full-width keyboard range
  const { startNote, endNote } = useMemo(() => {
    if (keyboardRange === '61') return { startNote: 36, endNote: 96 }; // C2..C7
    if (keyboardRange === '2oct') return { startNote: 48, endNote: 72 }; // C3..C5
    return { startNote: 48, endNote: 84 }; // 3oct: C3..C6
  }, [keyboardRange]);

  const whiteNotes = useMemo(() => {
    const arr: number[] = [];
    for (let n = startNote; n <= endNote; n += 1) {
      if (!isBlackKey(n)) arr.push(n);
    }
    return arr;
  }, [startNote, endNote]);

  return (
    <div className="mx-auto flex max-w-[1920px] flex-col gap-3 p-3">
      {/* TOP COMPACT 2-COLUMN SECTION: Preset Browser (left) + Jam Companion & Collapsible MIDI Monitor (right) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Compact Preset Browser */}
        <section className="flex flex-col rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 lg:col-span-8">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Music2 className={`h-4 w-4 ${theme.textClass}`} />
              <h2 className="text-xs font-black uppercase tracking-wider text-zinc-100">
                {t('play.presetsTitle')}
              </h2>
              <span className="rounded-md bg-zinc-950 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                {t('play.presetsCount', { count: filteredPresets.length })}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('play.searchPlaceholder')}
                  className="w-40 rounded-lg border border-zinc-700 bg-zinc-950 py-1 pl-6 pr-2 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none sm:w-48"
                />
              </div>

              <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950/70 px-2 py-1">
                <Volume2 className="h-3.5 w-3.5 text-zinc-400" />
                <span className="hidden text-[10px] text-zinc-400 sm:inline">
                  {t('play.masterVolume')}
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={snap.masterVolume}
                  onChange={(e) => setMasterVolume(Number(e.target.value))}
                  className="w-16 accent-cyan-400"
                />
                <span className="w-7 text-right font-mono text-[10px] text-zinc-300">
                  {Math.round(snap.masterVolume * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* Genre Filter Pills */}
          <div className="mb-2 flex flex-wrap gap-1">
            {GENRE_FILTERS.map((tag) => {
              const active = genreFilter === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setGenreFilter(tag)}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                    active
                      ? theme.badgeClass
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {t(`genres.${tag}`)}
                </button>
              );
            })}
          </div>

          {/* Dense Scrollable Preset Grid */}
          <div className="max-h-[195px] overflow-y-auto pr-1">
            {filteredPresets.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500">{t('play.noResults')}</div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                {snap.userFrankenPatches.map((patch) => {
                  const selected =
                    snap.playVoiceMode === 'franken' && snap.activeFrankenPatch.id === patch.id;
                  return (
                    <button
                      key={patch.id}
                      type="button"
                      onClick={() => loadFrankenPatch(patch, true)}
                      className={`flex flex-col justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                        selected
                          ? 'border-fuchsia-400 bg-zinc-800/95 shadow-md'
                          : 'border-fuchsia-500/30 bg-zinc-950/80 hover:border-fuchsia-400/60 hover:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-bold text-fuchsia-200">
                          {patch.name}
                        </span>
                        <span className="shrink-0 rounded bg-fuchsia-500/20 px-1 text-[8px] font-black uppercase text-fuchsia-300">
                          {patch.chassis}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[10px] text-zinc-400">
                        {t('play.mySoundsBadge')} • {t(`genres.${patch.genre}`)}
                      </p>
                    </button>
                  );
                })}
                {filteredPresets.map((preset) => {
                  const selected =
                    snap.playVoiceMode === 'preset' && preset.id === activePreset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => selectPreset(preset.id)}
                      className={`flex flex-col justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                        selected
                          ? 'bg-zinc-800/95 shadow-md'
                          : 'border-zinc-800/80 bg-zinc-950/70 hover:border-zinc-700 hover:bg-zinc-900'
                      }`}
                      style={
                        selected
                          ? {
                              borderColor: preset.accentColor,
                              boxShadow: `0 0 12px ${preset.accentColor}25`,
                            }
                          : undefined
                      }
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-bold text-zinc-100">
                          {preset.name}
                        </span>
                        {preset.engine === 'drums' && (
                          <Drum className="h-3 w-3 shrink-0 text-rose-400" />
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[10px] text-zinc-400">
                        {t(preset.subtitleKey)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right Compact Column: Jam Companion + Collapsible MIDI Monitor */}
        <section className="flex flex-col gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-zinc-100">
              {t('play.jamTitle')}
            </h2>
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-zinc-950 px-1.5 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
                {snap.jamBpm} BPM
              </span>
              <button
                type="button"
                onClick={() => void toggleJam()}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-black uppercase tracking-wide transition ${
                  snap.jamPlaying ? 'bg-rose-500 text-white hover:bg-rose-400' : theme.buttonClass
                }`}
              >
                {snap.jamPlaying ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{snap.jamPlaying ? t('play.jamStop') : t('play.jamPlay')}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {jamLoops.map((loop) => {
              const selected = loop.id === snap.jamLoopId;
              return (
                <button
                  key={loop.id}
                  type="button"
                  onClick={() => setJamLoop(loop.id)}
                  className={`rounded-lg border px-2 py-1 text-left transition ${
                    selected
                      ? 'border-cyan-400/70 bg-zinc-800/90'
                      : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                  }`}
                >
                  <div className="truncate text-[10px] font-bold text-zinc-100">
                    {t(loop.nameKey)}
                  </div>
                  <div className="text-[9px] text-zinc-400">
                    {t(`genres.${loop.genre}`)} • {loop.defaultBpm}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="range"
              min={60}
              max={220}
              step={1}
              value={snap.jamBpm}
              onChange={(e) => setJamBpm(Number(e.target.value))}
              className="w-28 accent-cyan-400"
            />
            <div className="grid flex-1 grid-cols-16 gap-[2px]">
              {Array.from({ length: 16 }, (_, idx) => {
                const isCurrent = snap.jamPlaying && snap.jamStep === idx;
                return (
                  <div
                    key={idx}
                    className={`h-2 rounded-sm transition ${
                      isCurrent
                        ? 'bg-cyan-400 shadow-[0_0_6px_#22d3ee]'
                        : idx % 4 === 0
                          ? 'bg-zinc-700'
                          : 'bg-zinc-800/80'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Collapsible Live MIDI Monitor */}
          <div className="border-t border-zinc-800 pt-2">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setMidiMonitorOpen(!midiMonitorOpen)}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-300 hover:text-white"
              >
                <Activity className={`h-3.5 w-3.5 ${theme.textClass}`} />
                <span>{t('play.monitorTitle')}</span>
                {midiMonitorOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
              <div className="flex items-center gap-1">
                {midiMonitorOpen && (
                  <button
                    type="button"
                    onClick={() => clearMidiLog()}
                    className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-400 hover:text-white"
                  >
                    <Trash2 className="h-3 w-3" />
                    {t('play.monitorClear')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMidiMonitorOpen(!midiMonitorOpen)}
                  className="text-[10px] text-zinc-400 hover:text-zinc-200"
                >
                  {midiMonitorOpen ? t('play.monitorHide') : t('play.monitorShow')}
                </button>
              </div>
            </div>

            {midiMonitorOpen && (
              <div className="mt-1.5 max-h-24 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950/90 p-1.5 font-mono text-[10px]">
                {snap.midiLog.length === 0 ? (
                  <div className="py-2 text-center font-sans text-[10px] text-zinc-500">
                    {t('play.monitorEmpty')}
                  </div>
                ) : (
                  <ul className="space-y-0.5">
                    {snap.midiLog.slice(0, 12).map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-2 truncate rounded bg-zinc-900/60 px-1.5 py-0.5"
                      >
                        <span className="truncate text-zinc-200">{entry.summary}</span>
                        <span className="shrink-0 text-[9px] uppercase text-cyan-400">
                          {entry.eventType}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* MAIN FULL-WIDTH DOMINANT KEYBOARD SECTION */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3">
        {/* Keyboard Toolbar: Range, Scale Assist, Live Chord Detector, Pitch/Mod/Sustain */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Live Chord Detector */}
            <div className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                {t('play.chordLabel')}:
              </span>
              <span
                className="min-w-[42px] font-mono text-sm font-black"
                style={{ color: detectedChord ? theme.hex : '#52525b' }}
              >
                {detectedChord ?? t('play.chordEmpty')}
              </span>
            </div>

            {/* Range Switcher */}
            <div className="flex overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950 text-[10px] font-bold">
              {(['61', '3oct', '2oct'] as KeyboardRangeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setKeyboardRange(mode)}
                  className={`px-2 py-1 transition ${
                    keyboardRange === mode
                      ? `${theme.buttonClass}`
                      : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                  }`}
                >
                  {t(`play.ranges.${mode}`)}
                </button>
              ))}
            </div>

            {/* Scale Assist */}
            <label className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-[10px] font-bold text-zinc-400">
              <span>{t('play.scaleLabel')}:</span>
              <select
                value={selectedScale}
                onChange={(e) => setSelectedScale(e.target.value as typeof selectedScale)}
                className="bg-transparent text-zinc-100 focus:outline-none"
              >
                {SCALES.map((sc) => (
                  <option key={sc.id} value={sc.id} className="bg-zinc-900">
                    {t(sc.labelKey)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Pitch Bend, Mod Wheel, Sustain */}
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <label className="flex items-center gap-1.5 text-zinc-400">
              <span>{useEnTerms ? t('play.pitchBendEn') : t('play.pitchBend')}</span>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={snap.pitchBend}
                onChange={(e) => setPitchBend(Number(e.target.value))}
                onPointerUp={() => setPitchBend(0)}
                className="w-20 accent-cyan-400"
              />
            </label>
            <label className="flex items-center gap-1.5 text-zinc-400">
              <span>{useEnTerms ? t('play.modWheelEn') : t('play.modWheel')}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={snap.modWheel}
                onChange={(e) => setModWheel(Number(e.target.value))}
                className="w-20 accent-purple-400"
              />
            </label>
            <span
              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                snap.sustainDown
                  ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-500'
              }`}
            >
              {useEnTerms ? t('play.sustainEn') : t('play.sustain')}
            </span>
          </div>
        </div>

        {/* Full-Width Large Piano Keys (196px tall) */}
        <div className="relative flex h-[196px] select-none overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-1.5">
          <div className="relative flex flex-1" style={{ minWidth: keyboardRange === '61' ? 980 : 680 }}>
            {whiteNotes.map((note) => {
              const active = activeNotesSet.has(note);
              const vel = snap.activeNoteVelocities[note] ?? 0.85;
              const inScale = isNoteInScale(note, selectedScale);
              const sharpNote = note + 1;
              const hasSharp = sharpNote <= endNote && isBlackKey(sharpNote);
              const sharpActive = hasSharp && activeNotesSet.has(sharpNote);
              const sharpVel = snap.activeNoteVelocities[sharpNote] ?? 0.85;
              const sharpInScale = hasSharp && isNoteInScale(sharpNote, selectedScale);

              return (
                <div key={note} className="relative flex flex-1">
                  <button
                    type="button"
                    onPointerDown={() => void noteOn(note, 108)}
                    onPointerUp={() => noteOff(note)}
                    onPointerLeave={() => {
                      if (active) noteOff(note);
                    }}
                    className={`flex flex-1 flex-col items-center justify-end rounded-b-lg border border-zinc-800 pb-2 text-[10px] font-bold transition ${
                      active
                        ? 'text-zinc-950'
                        : inScale
                          ? 'bg-cyan-50 text-cyan-900 hover:bg-cyan-100'
                          : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: theme.hex,
                            boxShadow: `0 0 ${Math.round(12 + vel * 20)}px ${theme.hex}`,
                          }
                        : undefined
                    }
                  >
                    {inScale && !active && (
                      <span
                        className="mb-1 h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: theme.hex }}
                      />
                    )}
                    <span className={keyboardRange === '61' ? 'text-[8px]' : 'text-[10px]'}>
                      {formatMidiNote(note)}
                    </span>
                  </button>

                  {hasSharp && (
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        void noteOn(sharpNote, 112);
                      }}
                      onPointerUp={(e) => {
                        e.stopPropagation();
                        noteOff(sharpNote);
                      }}
                      onPointerLeave={() => {
                        if (sharpActive) noteOff(sharpNote);
                      }}
                      className={`absolute -right-[32%] top-0 z-10 flex h-[60%] w-[64%] flex-col items-center justify-end rounded-b-md border border-zinc-950 pb-1 text-[8px] font-bold shadow-md transition ${
                        sharpActive
                          ? 'text-white'
                          : sharpInScale
                            ? 'bg-zinc-800 text-cyan-300 hover:bg-zinc-700'
                            : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                      }`}
                      style={
                        sharpActive
                          ? {
                              backgroundColor: '#f43f5e',
                              boxShadow: `0 0 ${Math.round(10 + sharpVel * 18)}px #f43f5e`,
                            }
                          : undefined
                      }
                    >
                      {sharpInScale && !sharpActive && (
                        <span className="mb-0.5 h-1 w-1 rounded-full bg-cyan-400" />
                      )}
                      {keyboardRange !== '61' && <span>{NOTE_NAMES[sharpNote % 12]}</span>}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Compact 16 Quick RGB Pads OR 20 Procedural One-Shot FX */}
        <div className="mt-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPadStripMode('pads')}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                  padStripMode === 'pads'
                    ? theme.badgeClass
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t('play.padsTitle')} (16)
              </button>
              <button
                type="button"
                onClick={() => setPadStripMode('oneshots')}
                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                  padStripMode === 'oneshots'
                    ? theme.badgeClass
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t('play.oneShotsTitle')} (20)
              </button>
            </div>
          </div>

          {padStripMode === 'pads' ? (
            <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-16">
              {Array.from({ length: 16 }, (_, idx) => {
                const row = Math.floor(idx / 8);
                const col = idx % 8;
                const drumPad = activePreset.drumPads?.[idx % Math.max(1, activePreset.drumPads.length)];
                const mappedNote = 36 + idx;
                const active = activeNotesSet.has(mappedNote);
                const padColors = ['#22d3ee', '#38bdf8', '#a855f7', '#f43f5e', '#f97316', '#facc15', '#4ade80', '#ec4899'];
                const padColor = padColors[col] ?? '#22d3ee';

                return (
                  <button
                    key={idx}
                    type="button"
                    onPointerDown={() => void padTrigger(row, col, true)}
                    onPointerUp={() => void padTrigger(row, col, false)}
                    onPointerLeave={() => {
                      if (active) void padTrigger(row, col, false);
                    }}
                    className={`rounded-md border px-1 py-1.5 text-center text-[9px] font-bold transition ${
                      active
                        ? 'scale-[0.96] text-zinc-950'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600'
                    }`}
                    style={
                      active
                        ? { backgroundColor: padColor, borderColor: padColor, boxShadow: `0 0 10px ${padColor}` }
                        : { borderBottomColor: `${padColor}88`, borderBottomWidth: 2 }
                    }
                  >
                    <div className="truncate">
                      {activePreset.engine === 'drums' && drumPad
                        ? drumPad.shortLabel
                        : `P${idx + 1}`}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 lg:grid-cols-10">
              {ONE_SHOT_FX_BANK.map((fx) => (
                <button
                  key={fx.id}
                  type="button"
                  onPointerDown={() => void triggerOneShotFx(fx.id)}
                  className="rounded-md border border-zinc-800 bg-zinc-950 px-1.5 py-1.5 text-center text-[9px] font-bold text-zinc-200 transition hover:bg-zinc-800 active:scale-95"
                  style={{ borderBottomColor: fx.color, borderBottomWidth: 2 }}
                >
                  <div className="truncate">{t(fx.labelKey)}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* BOTTOM FULL-WIDTH COMPACT 4-MODULE FX RACK WITH ROTARY KNOBS */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className={`h-4 w-4 ${theme.textClass}`} />
            <h2 className="text-xs font-black uppercase tracking-wider text-zinc-100">
              {useEnTerms ? t('play.fxTitleEn') : t('play.fxTitle')}
            </h2>
            <span className="hidden text-[10px] text-zinc-500 sm:inline">{t('play.fxHint')}</span>
          </div>
          <span className="text-[10px] text-zinc-500">{t('play.keyboardHint')}</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {FX_ORDER.map((id) => {
            const mod = snap.fx[id];
            const defaults = FX_DEFAULTS[id];
            const targetId = `fx.${id}`;
            const isLearning = snap.learningTargetId === targetId;
            const mapping = snap.midiLearnMappings.find((m) => m.targetId === targetId);
            const modLabel = t(useEnTerms ? `play.fxModules.${id}.nameEn` : `play.fxModules.${id}.name`);
            const primaryLabel = t(
              useEnTerms ? `play.fxModules.${id}.primaryEn` : `play.fxModules.${id}.primary`
            );
            const secondaryLabel = t(
              useEnTerms ? `play.fxModules.${id}.secondaryEn` : `play.fxModules.${id}.secondary`
            );

            return (
              <div
                key={id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                  mod.enabled
                    ? 'border-zinc-700 bg-zinc-950/90'
                    : 'border-zinc-800/70 bg-zinc-950/40 opacity-70'
                }`}
              >
                <div className="flex min-w-0 flex-col justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFxEnabled(id, !mod.enabled)}
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        mod.enabled
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      <Power className="h-3 w-3" />
                      {mod.enabled ? t('play.on') : t('play.off')}
                    </button>
                    <span className="truncate text-xs font-bold text-zinc-100">{modLabel}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleMidiLearn(targetId, modLabel)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold transition ${
                        isLearning
                          ? 'animate-pulse border-amber-400 bg-amber-400/20 text-amber-300'
                          : mapping
                            ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                            : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Radio className="h-3 w-3" />
                      <span>
                        {isLearning
                          ? t('play.midiLearning')
                          : mapping
                            ? `CC ${mapping.controller}`
                            : useEnTerms
                              ? t('play.midiLearnEn')
                              : t('play.midiLearn')}
                      </span>
                    </button>
                    {mapping && (
                      <button
                        type="button"
                        onClick={() => clearMidiLearnMapping(targetId)}
                        title={t('play.clearMap')}
                        className="rounded-md border border-zinc-700 bg-zinc-900 p-1 text-zinc-400 hover:text-rose-400"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <RotaryKnob
                    label={primaryLabel}
                    value={mod.amount}
                    defaultValue={defaults.primary}
                    color={defaults.color}
                    onChange={(val) => setFxAmount(id, val)}
                  />
                  <RotaryKnob
                    label={secondaryLabel}
                    value={mod.secondary}
                    defaultValue={defaults.secondary}
                    color="#a1a1aa"
                    size={40}
                    onChange={(val) => setFxSecondary(id, val)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
