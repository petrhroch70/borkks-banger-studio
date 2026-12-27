import {
  Activity,
  ChevronDown,
  ChevronUp,
  Drum,
  Music2,
  Play,
  Power,
  Radio,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Square,
  Star,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ONE_SHOT_FX_BANK } from '../../assets/sounds/oneShotFx';
import { HelpTooltip } from '../../components/HelpTooltip';
import { RotaryKnob } from '../../components/RotaryKnob';
import { JamRecorder } from '../../core/audio/JamRecorder';
import { detectChordName, isNoteInScale, SCALES } from '../../core/audio/musicTheory';
import { getStudioRuntime } from '../../core/runtime/StudioRuntime';
import { saveBinaryFile } from '../../core/storage/TauriStorageAdapter';
import type { FxModuleId, PresetCategory, PresetGenreTag } from '../../core/audio/types';
import type { DrumPadKind } from '../../core/runtime/drumPadDefaults';
import type { OneFingerChordMode } from '../../core/runtime/StudioRuntime';
import { ACCENT_THEMES, useProfileStore } from '../../store/useProfileStore';
import { useStudioStore, type KeyboardRangeMode } from '../../store/useStudioStore';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
type SoundCategoryFilter = 'all' | 'favorites' | 'hd-only' | PresetCategory;

const CATEGORY_FILTERS: ReadonlyArray<SoundCategoryFilter> = [
  'all',
  'hd-only',
  'favorites',
  'piano-keys',
  'guitar-bass',
  'pixel-synth',
  'orchestra',
  'drums',
];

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
const STUDIO_DRUM_PADS: ReadonlyArray<{
  id: DrumPadKind;
  kind: DrumPadKind;
  labelKey: string;
  color: string;
  hotkey: string;
}> = [
  { id: 'kick', kind: 'kick', labelKey: 'play.drumPads.kick', color: '#f43f5e', hotkey: '1' },
  { id: 'snare', kind: 'snare', labelKey: 'play.drumPads.snare', color: '#f97316', hotkey: '2' },
  { id: 'hihatClosed', kind: 'hihatClosed', labelKey: 'play.drumPads.hihatClosed', color: '#facc15', hotkey: '3' },
  { id: 'hihatOpen', kind: 'hihatOpen', labelKey: 'play.drumPads.hihatOpen', color: '#a3e635', hotkey: '4' },
  { id: 'tomLow', kind: 'tomLow', labelKey: 'play.drumPads.tomLow', color: '#22d3ee', hotkey: '5' },
  { id: 'tomHigh', kind: 'tomHigh', labelKey: 'play.drumPads.tomHigh', color: '#38bdf8', hotkey: '6' },
  { id: 'crash', kind: 'crash', labelKey: 'play.drumPads.crash', color: '#a855f7', hotkey: '7' },
  { id: 'sub808', kind: 'sub808', labelKey: 'play.drumPads.sub808', color: '#ec4899', hotkey: '8' },
];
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
  const [categoryFilter, setCategoryFilter] = useState<SoundCategoryFilter>('all');
  const [genreFilter, setGenreFilter] = useState<'all' | PresetGenreTag>('all');
  const [padStripMode, setPadStripMode] = useState<'drums' | 'oneshots'>('drums');
  const [padsExpanded, setPadsExpanded] = useState(true);
  const [litPadId, setLitPadId] = useState<string | null>(null);

  const presets = useStudioStore((s) => s.presets);
  const jamLoops = useStudioStore((s) => s.jamLoops);
  const snap = useStudioStore((s) => s.snapshot);
  const showEnStudioTerms = useStudioStore((s) => s.showEnStudioTerms);
  const keyboardRange = useStudioStore((s) => s.keyboardRange);
  const selectedScale = useStudioStore((s) => s.selectedScale);
  const midiMonitorOpen = useStudioStore((s) => s.midiMonitorOpen);
  const favoritePresetIds = useStudioStore((s) => s.favoritePresetIds);

  const selectPreset = useStudioStore((s) => s.selectPreset);
  const loadFrankenPatch = useStudioStore((s) => s.loadFrankenPatch);
  const setMasterVolume = useStudioStore((s) => s.setMasterVolume);
  const noteOn = useStudioStore((s) => s.noteOn);
  const noteOff = useStudioStore((s) => s.noteOff);
  const triggerDrumPadKind = useStudioStore((s) => s.triggerDrumPadKind);
  const triggerOneShotFx = useStudioStore((s) => s.triggerOneShotFx);
  const toggleFavoritePreset = useStudioStore((s) => s.toggleFavoritePreset);
  const setOneFingerMode = useStudioStore((s) => s.setOneFingerMode);
  const startDrumPadLearn = useStudioStore((s) => s.startDrumPadLearn);
  const resetDrumPadMappings = useStudioStore((s) => s.resetDrumPadMappings);
  const syncLaunchpadPlayDrumPads = useStudioStore((s) => s.syncLaunchpadPlayDrumPads);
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

  const jamRecorderRef = useRef<JamRecorder | null>(null);
  const [jamRecording, setJamRecording] = useState(false);

  const handleToggleJamRecord = async () => {
    if (!jamRecorderRef.current) {
      jamRecorderRef.current = new JamRecorder();
    }
    if (jamRecording) {
      const blob = await jamRecorderRef.current.stop();
      setJamRecording(false);
      if (blob) {
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
        await saveBinaryFile(`bbs-jam-${stamp}.webm`, blob);
      }
      return;
    }
    const runtime = getStudioRuntime();
    await runtime.unlockAudio();
    const ok = jamRecorderRef.current.start(runtime.getMasterAudioStream());
    if (ok) setJamRecording(true);
  };

  // Flash corresponding on-screen drum pad whenever a physical MIDI pad triggers it
  useEffect(() => {
    if (!snap.lastTriggeredDrumPad) return;
    const hitKind = snap.lastTriggeredDrumPad.kind;
    setLitPadId(hitKind);
    const id = window.setTimeout(() => {
      setLitPadId((cur) => (cur === hitKind ? null : cur));
    }, 150);
    return () => window.clearTimeout(id);
  }, [snap.lastTriggeredDrumPad]);

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return presets.filter((preset) => {
      if (categoryFilter === 'favorites' && !favoritePresetIds.includes(preset.id)) return false;
      if (categoryFilter === 'hd-only' && !preset.isHdSample) return false;
      if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'favorites' &&
        categoryFilter !== 'hd-only' &&
        preset.category !== categoryFilter
      ) {
        return false;
      }
      if (genreFilter !== 'all' && !preset.tags.includes(genreFilter)) {
        return false;
      }
      if (!q) return true;
      const sub = t(preset.subtitleKey).toLowerCase();
      return preset.name.toLowerCase().includes(q) || sub.includes(q);
    });
  }, [presets, categoryFilter, genreFilter, favoritePresetIds, searchQuery, t]);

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

  const blackKeysLayout = useMemo(() => {
    const totalWhites = Math.max(1, whiteNotes.length);
    const items: Array<{ note: number; leftPercent: number; widthPercent: number }> = [];
    for (let idx = 0; idx < whiteNotes.length; idx += 1) {
      const sharpNote = whiteNotes[idx]! + 1;
      if (sharpNote <= endNote && isBlackKey(sharpNote)) {
        items.push({
          note: sharpNote,
          leftPercent: ((idx + 1) / totalWhites) * 100,
          widthPercent: (0.62 / totalWhites) * 100,
        });
      }
    }
    return items;
  }, [whiteNotes, endNote]);

  const handleDrumPadHit = (id: DrumPadKind, kind: DrumPadKind) => {
    void triggerDrumPadKind(kind, 0.92);
    setLitPadId(id);
    window.setTimeout(() => {
      setLitPadId((cur) => (cur === id ? null : cur));
    }, 140);
  };

  return (
    <div className="mx-auto flex max-w-[1920px] flex-col gap-3 p-3">
      {/* TOP COMPACT 2-COLUMN SECTION: Preset Browser (left) + Jam Companion & Collapsible MIDI Monitor (right) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Compact Preset Browser */}
        <section className="bbs-panel flex flex-col rounded-2xl p-3 lg:col-span-8">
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
                  max={1.5}
                  step={0.01}
                  value={snap.masterVolume}
                  onChange={(e) => setMasterVolume(Number(e.target.value))}
                  className="w-16 accent-cyan-400"
                />
                <span className="w-8 text-right font-mono text-[10px] text-zinc-300">
                  {Math.round(snap.masterVolume * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* Row 1: Instrument Category Filter Pills (All, HD Samples, Favorites, Piano, Guitar, Synth, Orchestra, Drums) */}
          <div className="mb-1.5 flex flex-wrap gap-1">
            {CATEGORY_FILTERS.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-black transition ${
                    active
                      ? cat === 'hd-only'
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : theme.badgeClass
                      : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-600 hover:text-white'
                  }`}
                >
                  {cat === 'favorites' && <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />}
                  <span>{t(`play.categories.${cat}`)}</span>
                </button>
              );
            })}
          </div>

          {/* Row 2: Genre Filter Pills */}
          <div className="mb-2 flex flex-wrap gap-1">
            {GENRE_FILTERS.map((tag) => {
              const active = genreFilter === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setGenreFilter(tag)}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                      : 'border-zinc-800/80 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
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
                  const isFav = favoritePresetIds.includes(preset.id);
                  const isLoadingHd = snap.hdLoadingPresetId === preset.id;
                  const isLoadedHd = snap.loadedHdPresetIds.includes(preset.id);
                  return (
                    <div
                      key={preset.id}
                      onClick={() => selectPreset(preset.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') selectPreset(preset.id);
                      }}
                      className={`group flex cursor-pointer flex-col justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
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
                        <div className="flex shrink-0 items-center gap-1">
                          {preset.isHdSample && (
                            <span
                              className={`rounded px-1 text-[8px] font-black uppercase ${
                                isLoadingHd
                                  ? 'animate-pulse bg-amber-400/25 text-amber-300'
                                  : isLoadedHd
                                    ? 'bg-emerald-500/25 text-emerald-300'
                                    : 'bg-cyan-500/20 text-cyan-300'
                              }`}
                            >
                              {isLoadingHd ? 'HD...' : isLoadedHd ? 'HD ✓' : 'HD'}
                            </span>
                          )}
                          {preset.engine === 'drums' && (
                            <Drum className="h-3 w-3 text-rose-400" />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavoritePreset(preset.id);
                            }}
                            aria-label={t('play.toggleFavorite')}
                            className={`rounded p-0.5 transition ${
                              isFav
                                ? 'text-amber-400'
                                : 'text-zinc-600 opacity-0 hover:text-amber-300 group-hover:opacity-100'
                            }`}
                          >
                            <Star className={`h-3 w-3 ${isFav ? 'fill-amber-400' : ''}`} />
                          </button>
                        </div>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[10px] text-zinc-400">
                        {t(preset.subtitleKey)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right Compact Column: Jam Companion + Collapsible MIDI Monitor */}
        <section className="bbs-panel flex flex-col gap-2 rounded-2xl p-3 lg:col-span-4">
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
                onClick={() => void handleToggleJamRecord()}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-black uppercase tracking-wide transition ${
                  jamRecording
                    ? 'animate-pulse border-rose-400 bg-rose-500/20 text-rose-200'
                    : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-rose-400/60 hover:text-rose-200'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${jamRecording ? 'bg-rose-400' : 'bg-rose-500/80'}`} />
                <span>{jamRecording ? t('play.jamRecStop') : t('play.jamRec')}</span>
              </button>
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
      <section className="bbs-panel rounded-2xl p-3">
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
            <HelpTooltip text={t('tooltips.scaleAssist')}>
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
            </HelpTooltip>

            {/* 1-Finger Power Chord / Chord Assist (Instant WOW for Beginners!) */}
            <HelpTooltip text={t('tooltips.oneFingerChord')}>
              <label
                className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                  snap.oneFingerMode !== 'off'
                    ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                    : 'border-zinc-700 bg-zinc-950 text-zinc-400'
                }`}
              >
                <Sparkles className="h-3 w-3 text-amber-400" />
                <span>{t('play.oneFingerLabel')}:</span>
                <select
                  value={snap.oneFingerMode}
                  onChange={(e) => setOneFingerMode(e.target.value as OneFingerChordMode)}
                  className="bg-transparent text-zinc-100 focus:outline-none"
                >
                  <option value="off" className="bg-zinc-900">{t('play.oneFinger.off')}</option>
                  <option value="power" className="bg-zinc-900">{t('play.oneFinger.power')}</option>
                  <option value="minor" className="bg-zinc-900">{t('play.oneFinger.minor')}</option>
                  <option value="major" className="bg-zinc-900">{t('play.oneFinger.major')}</option>
                </select>
              </label>
            </HelpTooltip>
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

        {/* Full-Width Large Piano Keys (196px tall) — Multi-Touch Enabled White & Opaque Black Layers */}
        <div className="relative flex h-[196px] touch-none select-none overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-1.5">
          <div className="relative flex flex-1" style={{ minWidth: keyboardRange === '61' ? 980 : 680 }}>
            {/* Layer 1: White Keys */}
            <div className="flex flex-1 h-full">
              {whiteNotes.map((note) => {
                const active = activeNotesSet.has(note);
                const vel = snap.activeNoteVelocities[note] ?? 0.85;
                const inScale = isNoteInScale(note, selectedScale);

                return (
                  <button
                    key={note}
                    type="button"
                    onPointerDown={() => void noteOn(note, 108)}
                    onPointerUp={() => noteOff(note)}
                    onPointerLeave={() => {
                      if (active) noteOff(note);
                    }}
                    className={`flex flex-1 flex-col items-center justify-end rounded-b-lg border border-zinc-800 pb-2 text-[10px] font-bold transition-colors duration-75 ${
                      active
                        ? 'bbs-key-white-active text-zinc-950'
                        : inScale
                          ? 'bg-gradient-to-b from-cyan-50 to-cyan-200/80 text-cyan-950 hover:from-white hover:to-cyan-100'
                          : 'bbs-key-white text-zinc-600'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: theme.hex,
                            boxShadow: `inset 0 4px 12px rgba(0,0,0,0.3), 0 0 ${Math.round(12 + vel * 20)}px ${theme.hex}`,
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
                );
              })}
            </div>

            {/* Layer 2: Opaque Black Keys Overlay (Zero White-Border Bleed-Through) */}
            <div className="pointer-events-none absolute inset-0 z-20">
              {blackKeysLayout.map(({ note: sharpNote, leftPercent, widthPercent }) => {
                const sharpActive = activeNotesSet.has(sharpNote);
                const sharpVel = snap.activeNoteVelocities[sharpNote] ?? 0.85;
                const sharpInScale = isNoteInScale(sharpNote, selectedScale);

                return (
                  <button
                    key={sharpNote}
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
                    className={`pointer-events-auto absolute top-0 flex h-[60%] -translate-x-1/2 flex-col items-center justify-end rounded-b-md border border-zinc-950 pb-1 text-[8px] font-bold transition-colors duration-75 ${
                      sharpActive
                        ? 'bbs-key-black-active text-white'
                        : sharpInScale
                          ? 'bg-gradient-to-b from-zinc-700 to-zinc-900 text-cyan-300'
                          : 'bbs-key-black text-zinc-400'
                    }`}
                    style={{
                      left: `${leftPercent}%`,
                      width: `${widthPercent}%`,
                      ...(sharpActive
                        ? {
                            boxShadow: `inset 0 4px 10px rgba(0,0,0,0.45), 0 0 ${Math.round(10 + sharpVel * 18)}px #f43f5e`,
                          }
                        : {}),
                    }}
                  >
                    {sharpInScale && !sharpActive && (
                      <span className="mb-0.5 h-1 w-1 rounded-full bg-cyan-400" />
                    )}
                    {keyboardRange !== '61' && <span>{NOTE_NAMES[sharpNote % 12]}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Collapsible Live Performance Deck: 8 MIDI-Mappable Drum Pads OR 20 Clean One-Shot FX */}
        <div className="mt-2.5 space-y-2 border-t border-zinc-800/80 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPadsExpanded(!padsExpanded)}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-[10px] font-bold text-zinc-400 hover:text-zinc-100"
              >
                {padsExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                <span>{padsExpanded ? t('play.hidePads') : t('play.showPads')}</span>
              </button>

              {padsExpanded && (
                <>
                  <HelpTooltip text={t('tooltips.drumPads')}>
                    <button
                      type="button"
                      onClick={() => setPadStripMode('drums')}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase ${
                        padStripMode === 'drums'
                          ? theme.badgeClass
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Drum className="h-3 w-3" />
                      <span>{t('play.padsTitle')} (8)</span>
                    </button>
                  </HelpTooltip>
                  <HelpTooltip text={t('tooltips.oneShotFx')}>
                    <button
                      type="button"
                      onClick={() => setPadStripMode('oneshots')}
                      className={`rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase ${
                        padStripMode === 'oneshots'
                          ? theme.badgeClass
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {t('play.oneShotsTitle')} (20)
                    </button>
                  </HelpTooltip>
                </>
              )}
            </div>

            {padsExpanded && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-zinc-400">
                  {padStripMode === 'drums' ? t('play.padsHelperDrums') : t('play.padsHelperFx')}
                </span>
                {padStripMode === 'drums' && (
                  <div className="flex items-center gap-1">
                    <HelpTooltip text={t('tooltips.syncLaunchpadPads')} align="right">
                      <button
                        type="button"
                        onClick={syncLaunchpadPlayDrumPads}
                        className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-[10px] font-bold text-cyan-300 hover:border-cyan-400"
                      >
                        {t('play.syncLpPads')}
                      </button>
                    </HelpTooltip>
                    <button
                      type="button"
                      onClick={resetDrumPadMappings}
                      title={t('play.resetPads')}
                      className="rounded border border-zinc-800 bg-zinc-950 p-1 text-zinc-400 hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {padsExpanded &&
            (padStripMode === 'drums' ? (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {STUDIO_DRUM_PADS.map((pad) => {
                  const isLit = litPadId === pad.id;
                  const isLearning = snap.learningDrumPadKind === pad.kind;
                  const midiNote = snap.drumPadMidiNotes[pad.kind];
                  return (
                    <div
                      key={pad.id}
                      className={`flex flex-col overflow-hidden rounded-xl border transition duration-75 ${
                        isLit
                          ? 'scale-[0.97]'
                          : isLearning
                            ? 'animate-pulse border-amber-400 bg-amber-400/15'
                            : 'border-zinc-800 bg-zinc-950/90 hover:border-zinc-600'
                      }`}
                      style={
                        isLit
                          ? {
                              backgroundColor: pad.color,
                              borderColor: pad.color,
                              boxShadow: `0 0 18px ${pad.color}`,
                            }
                          : { borderBottomColor: pad.color, borderBottomWidth: 3 }
                      }
                    >
                      <button
                        type="button"
                        onPointerDown={() => handleDrumPadHit(pad.id, pad.kind)}
                        className={`flex-1 px-2 py-2 text-center ${
                          isLit ? 'text-zinc-950' : 'text-zinc-200'
                        }`}
                      >
                        <div className="truncate text-[11px] font-black tracking-wide">
                          {t(pad.labelKey)}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => startDrumPadLearn(pad.kind)}
                        className={`flex items-center justify-center gap-1 border-t py-0.5 font-mono text-[9px] font-bold transition ${
                          isLearning
                            ? 'border-amber-400/40 bg-amber-400 text-zinc-950'
                            : isLit
                              ? 'border-black/20 bg-black/15 text-zinc-950'
                              : 'border-zinc-800/80 bg-zinc-900/70 text-zinc-400 hover:text-cyan-300'
                        }`}
                      >
                        <Radio className="h-2.5 w-2.5" />
                        <span>{isLearning ? t('play.learnPadWaiting') : `MIDI #${midiNote}`}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 lg:grid-cols-10">
                {ONE_SHOT_FX_BANK.map((fx) => {
                  const isLit = litPadId === fx.id;
                  return (
                    <button
                      key={fx.id}
                      type="button"
                      onPointerDown={() => {
                        void triggerOneShotFx(fx.id);
                        setLitPadId(fx.id);
                        window.setTimeout(() => {
                          setLitPadId((cur) => (cur === fx.id ? null : cur));
                        }, 160);
                      }}
                      className={`rounded-lg border px-1.5 py-2 text-center text-[10px] font-bold transition duration-75 ${
                        isLit
                          ? 'scale-95 text-zinc-950'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-200 hover:bg-zinc-800'
                      }`}
                      style={
                        isLit
                          ? { backgroundColor: fx.color, borderColor: fx.color, boxShadow: `0 0 12px ${fx.color}` }
                          : { borderBottomColor: fx.color, borderBottomWidth: 2 }
                      }
                    >
                      <div className="truncate">{t(fx.labelKey)}</div>
                    </button>
                  );
                })}
              </div>
            ))}
        </div>
      </section>

      {/* BOTTOM FULL-WIDTH COMPACT 4-MODULE FX RACK WITH ROTARY KNOBS */}
      <section className="bbs-panel rounded-2xl p-3">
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
