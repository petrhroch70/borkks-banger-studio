import {
  Award,
  BookOpen,
  ChevronRight,
  Drum,
  FileMusic,
  Flame,
  Gamepad2,
  GraduationCap,
  Headphones,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Share2,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { STARTER_LEARN_SONGS } from '../../assets/songs/songLibrary';
import type { LearnSong, SongCollectionId } from '../../assets/songs/types';
import { HelpTooltip } from '../../components/HelpTooltip';
import {
  buildLearnSongFromMidi,
  parseMidiFilePreview,
  type ParsedMidiPreview,
} from '../../core/audio/midiFileImporter';
import { detectChordName } from '../../core/audio/musicTheory';
import { getRankForXp } from '../../core/gamification/gamificationEngine';
import type { LearnSessionResult } from '../../core/learn/learnEvaluator';
import { downloadLearnScoreCardPng } from '../../core/viral/scoreCard';
import { ACCENT_THEMES, useProfileStore } from '../../store/useProfileStore';
import { useStudioStore } from '../../store/useStudioStore';
import {
  FallingNotesCanvas,
  type KeyboardCalibSize,
  type LearnHandMode,
} from './FallingNotesCanvas';
import { MidiAcademyPanel } from './MidiAcademyPanel';
import { VexFlowStaff } from './VexFlowStaff';

const COLLECTIONS: ReadonlyArray<'all' | SongCollectionId> = [
  'all',
  'pixel-boss',
  'voxel-haunted',
  'classic-metal',
  'numetal-grunge',
  'punk-hype',
];

function starsForAccuracy(acc: number): number {
  if (acc >= 90) return 3;
  if (acc >= 75) return 2;
  if (acc >= 50) return 1;
  return 0;
}

export function LearnView() {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState<'songs' | 'academy'>('songs');
  const [collection, setCollection] = useState<'all' | SongCollectionId>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<number>(0);
  const [selectedSongId, setSelectedSongId] = useState<string>(STARTER_LEARN_SONGS[0]!.id);
  const [playing, setPlaying] = useState(false);
  const [speedPercent, setSpeedPercent] = useState(100);
  const [handMode, setHandMode] = useState<LearnHandMode>('right');
  // Fun Arcade / Flow mode by default! Practice (Wait Mode) is 1-click switchable.
  const [waitMode, setWaitMode] = useState(false);
  const [demoListenMode, setDemoListenMode] = useState(false);
  const [backingDrums, setBackingDrums] = useState(true);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopStartBar, setLoopStartBar] = useState(1);
  const [loopEndBar, setLoopEndBar] = useState(4);
  const [keyboardSize, setKeyboardSize] = useState<KeyboardCalibSize>('auto');
  const [showVexFlow, setShowVexFlow] = useState(false);
  const [measureBeat, setMeasureBeat] = useState(0);
  const [resetToken, setResetToken] = useState(0);
  const [lastResult, setLastResult] = useState<LearnSessionResult | null>(null);

  // MIDI drag & drop import state
  const [midiPreview, setMidiPreview] = useState<ParsedMidiPreview | null>(null);
  const [importRightIdx, setImportRightIdx] = useState(0);
  const [importLeftIdx, setImportLeftIdx] = useState<number>(-1);
  const [importError, setImportError] = useState<string | null>(null);

  const snap = useStudioStore((s) => s.snapshot);
  const selectPreset = useStudioStore((s) => s.selectPreset);
  const unlockAudio = useStudioStore((s) => s.unlockAudio);
  const setVirtualOctave = useStudioStore((s) => s.setVirtualOctave);
  const addImportedLearnSong = useStudioStore((s) => s.addImportedLearnSong);
  const deleteImportedLearnSong = useStudioStore((s) => s.deleteImportedLearnSong);
  const recordLearnResult = useStudioStore((s) => s.recordLearnResult);

  const activeProfile = useProfileStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!
  );
  const theme = ACCENT_THEMES[activeProfile.accent];

  const allSongs: LearnSong[] = useMemo(
    () => [...snap.importedSongs, ...STARTER_LEARN_SONGS],
    [snap.importedSongs]
  );

  const filteredSongs = useMemo(() => {
    return allSongs.filter((s) => {
      if (collection !== 'all' && !s.isImported && s.collection !== collection) return false;
      if (difficultyFilter > 0 && s.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [allSongs, collection, difficultyFilter]);

  const activeSong = useMemo(
    () => allSongs.find((s) => s.id === selectedSongId) ?? STARTER_LEARN_SONGS[0]!,
    [allSongs, selectedSongId]
  );

  const detectedChord = useMemo(() => detectChordName(snap.activeNotes), [snap.activeNotes]);
  const totalBars = Math.max(4, Math.ceil(activeSong.totalBeats / 4));

  const alignVirtualOctaveForSong = (song: LearnSong, mode: LearnHandMode) => {
    if (!snap.virtualMidiEnabled) return;
    const relevant = song.notes.filter((n) => mode === 'both' || n.hand === mode);
    if (relevant.length === 0) return;
    const minMidi = Math.min(...relevant.map((n) => n.midi));
    const idealOct = Math.max(2, Math.min(5, Math.floor(minMidi / 12) - 1));
    setVirtualOctave(idealOct);
  };

  const handleSelectSong = (song: LearnSong) => {
    setSelectedSongId(song.id);
    setPlaying(false);
    setDemoListenMode(false);
    setLastResult(null);
    setMeasureBeat(0);
    setResetToken((n) => n + 1);
    selectPreset(song.recommendedPresetId);
    alignVirtualOctaveForSong(song, handMode);
  };

  const handleTogglePlay = async () => {
    if (!snap.audioUnlocked) {
      await unlockAudio();
    }
    if (demoListenMode) {
      setDemoListenMode(false);
      setResetToken((n) => n + 1);
    }
    if (!playing && lastResult) {
      setResetToken((n) => n + 1);
    }
    alignVirtualOctaveForSong(activeSong, handMode);
    setLastResult(null);
    setPlaying((p) => !p);
  };

  const handleToggleDemoListen = async () => {
    if (!snap.audioUnlocked) {
      await unlockAudio();
    }
    if (demoListenMode && playing) {
      setPlaying(false);
      setDemoListenMode(false);
      return;
    }
    setLastResult(null);
    setDemoListenMode(true);
    setResetToken((n) => n + 1);
    setPlaying(true);
  };

  const handleRestart = async () => {
    if (!snap.audioUnlocked) {
      await unlockAudio();
    }
    setDemoListenMode(false);
    setLastResult(null);
    setResetToken((n) => n + 1);
    setMeasureBeat(0);
    setPlaying(true);
  };

  const handlePlayNextSong = async () => {
    const idx = filteredSongs.findIndex((s) => s.id === activeSong.id);
    const next = filteredSongs[(idx + 1) % Math.max(1, filteredSongs.length)];
    if (!next) return;
    handleSelectSong(next);
    if (!snap.audioUnlocked) {
      await unlockAudio();
    }
    setPlaying(true);
  };

  const handleComplete = async (res: LearnSessionResult) => {
    setPlaying(false);
    if (demoListenMode) {
      setDemoListenMode(false);
      return;
    }
    const { isNewRecord } = await recordLearnResult(res);
    setLastResult({ ...res, isNewRecord });
  };

  const handleMidiFile = async (file: File) => {
    setImportError(null);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseMidiFilePreview(file.name, buffer);
      if (parsed.tracks.length === 0) {
        setImportError(t('learn.importEmpty'));
        return;
      }
      setMidiPreview(parsed);
      setImportRightIdx(parsed.tracks[0]!.index);
      setImportLeftIdx(parsed.tracks[1]?.index ?? -1);
    } catch {
      setImportError(t('learn.importError'));
    }
  };

  const handleConfirmImport = async () => {
    if (!midiPreview) return;
    const song = buildLearnSongFromMidi(midiPreview, {
      rightTrackIndex: importRightIdx,
      leftTrackIndex: importLeftIdx >= 0 ? importLeftIdx : null,
    });
    await addImportedLearnSong(song);
    setMidiPreview(null);
    handleSelectSong(song);
  };

  const resultStars = lastResult ? starsForAccuracy(lastResult.accuracyPercent) : 0;

  return (
    <div className="mx-auto max-w-[1920px] space-y-3 p-3">
      {/* Sub-navigation: Arcade Song Stage vs MIDI & Sound Academy */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('songs')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-1.5 text-xs font-black uppercase tracking-wider transition ${
              subTab === 'songs'
                ? `${theme.buttonClass} border-transparent`
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            <span>{t('learn.songLibrary')} (45+)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('academy')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-1.5 text-xs font-black uppercase tracking-wider transition ${
              subTab === 'academy'
                ? `${theme.buttonClass} border-transparent`
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span>{t('academy.tabTitle')} ({snap.gamification.completedMissionIds.length}/8)</span>
          </button>
        </div>

        {/* Arcade Quick Tip */}
        {subTab === 'songs' && (
          <div className="hidden items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3 py-1 text-[11px] text-zinc-300 md:flex">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <span>{t('learn.arcadeTip')}</span>
          </div>
        )}
      </div>

      {subTab === 'academy' ? (
        <MidiAcademyPanel />
      ) : (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
          {/* LEFT SIDEBAR: 45 Songs Library + Drag & Drop .mid Import */}
          <aside className="bbs-panel flex flex-col gap-3 rounded-2xl p-3 xl:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-zinc-100">
                <BookOpen className={`h-4 w-4 ${theme.textClass}`} />
                <span>{t('learn.songLibrary')}</span>
              </h2>
              <span className="rounded bg-zinc-950 px-2 py-0.5 text-[10px] font-bold text-zinc-400">
                {filteredSongs.length} / {allSongs.length}
              </span>
            </div>

            {/* Drag & Drop .mid Importer */}
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file) void handleMidiFile(file);
              }}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-950/70 px-3 py-2 text-xs text-zinc-300 transition hover:border-cyan-400/60"
            >
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-cyan-400" />
                <span>{t('learn.dropMidi')}</span>
              </div>
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-bold text-zinc-300">
                .MID
              </span>
              <input
                type="file"
                accept=".mid,.midi"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleMidiFile(file);
                }}
              />
            </label>

            {importError && <div className="text-[11px] font-semibold text-rose-400">{importError}</div>}

            {midiPreview && (
              <div className="space-y-2 rounded-xl border border-cyan-500/40 bg-zinc-950 p-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-cyan-300">
                  <FileMusic className="h-3.5 w-3.5" />
                  <span className="truncate">{midiPreview.fileName}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="text-zinc-400">
                    {t('learn.rightTrack')}
                    <select
                      value={importRightIdx}
                      onChange={(e) => setImportRightIdx(Number(e.target.value))}
                      className="mt-1 w-full rounded bg-zinc-900 p-1 text-zinc-100"
                    >
                      {midiPreview.tracks.map((tr) => (
                        <option key={tr.index} value={tr.index}>
                          {tr.name} ({tr.noteCount})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-zinc-400">
                    {t('learn.leftTrack')}
                    <select
                      value={importLeftIdx}
                      onChange={(e) => setImportLeftIdx(Number(e.target.value))}
                      className="mt-1 w-full rounded bg-zinc-900 p-1 text-zinc-100"
                    >
                      <option value={-1}>{t('learn.autoSplit')}</option>
                      {midiPreview.tracks.map((tr) => (
                        <option key={tr.index} value={tr.index}>
                          {tr.name} ({tr.noteCount})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleConfirmImport()}
                    className={`flex-1 rounded-lg py-1 text-xs font-black ${theme.buttonClass}`}
                  >
                    {t('learn.importSave')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMidiPreview(null)}
                    className="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-400"
                  >
                    {t('learn.cancel')}
                  </button>
                </div>
              </div>
            )}

            {/* Collection Filter Pills */}
            <div className="flex flex-wrap gap-1">
              {COLLECTIONS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setCollection(col)}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                    collection === col
                      ? theme.badgeClass
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {t(`learn.collections.${col}`)}
                </button>
              ))}
            </div>

            {/* Difficulty Filter */}
            <div className="flex items-center gap-1 text-[10px]">
              <span className="font-bold text-zinc-500">{t('learn.difficulty')}:</span>
              {[0, 1, 2, 3, 4, 5].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficultyFilter(d)}
                  className={`rounded px-1.5 py-0.5 font-bold ${
                    difficultyFilter === d
                      ? 'bg-amber-400 text-zinc-950'
                      : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {d === 0 ? t('genres.all') : `${d}★`}
                </button>
              ))}
            </div>

            {/* Scrollable Song List with Earned Stars */}
            <div className="max-h-[490px] space-y-1.5 overflow-y-auto pr-1">
              {filteredSongs.map((song) => {
                const selected = song.id === activeSong.id;
                const rec = snap.songRecords[song.id];
                const recStars = rec ? starsForAccuracy(rec.bestAccuracy) : 0;
                return (
                  <div
                    key={song.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                      selected
                        ? 'border-cyan-400/70 bg-zinc-800/90 shadow-md'
                        : 'border-zinc-800/80 bg-zinc-950/70 hover:border-zinc-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSong(song)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-zinc-100">{song.title}</span>
                        {song.isImported && (
                          <span className="rounded bg-cyan-500/20 px-1 text-[9px] font-black text-cyan-300">
                            MID
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[10px] text-zinc-400">
                        <span>{song.bpm} BPM</span>
                        <span>•</span>
                        <span>{song.keyLabel}</span>
                        <span>•</span>
                        <span className="inline-flex text-amber-400/80">
                          {Array.from({ length: song.difficulty }, (_, i) => (
                            <Star key={i} className="h-2.5 w-2.5 fill-amber-400/80" />
                          ))}
                        </span>
                      </div>
                    </button>
                    <div className="flex items-center gap-1.5">
                      {rec && (
                        <div className="flex flex-col items-end">
                          <div className="flex text-[10px]">
                            {[0, 1, 2].map((s) => (
                              <span
                                key={s}
                                className={s < recStars ? 'text-amber-400' : 'text-zinc-700'}
                              >
                                ★
                              </span>
                            ))}
                          </div>
                          <span className="font-mono text-[9px] font-bold text-emerald-300">
                            {rec.bestScore.toLocaleString()}
                          </span>
                        </div>
                      )}
                      {song.isImported && (
                        <button
                          type="button"
                          onClick={() => void deleteImportedLearnSong(song.id)}
                          className="rounded p-1 text-zinc-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* RIGHT MAIN ARCADE STAGE */}
          <section className="flex flex-col gap-3 xl:col-span-8">
            {/* Primary Arcade Controls Bar */}
            <div className="bbs-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleTogglePlay()}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black uppercase tracking-wider shadow-lg transition ${
                    playing ? 'bg-rose-500 text-white hover:bg-rose-400' : theme.buttonClass
                  }`}
                >
                  {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{playing ? t('learn.pause') : t('learn.play')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleRestart()}
                  className="rounded-xl border border-zinc-700 bg-zinc-950 p-2 text-zinc-300 hover:bg-zinc-800"
                  title={t('learn.restart')}
                >
                  <RotateCcw className="h-4 w-4" />
                </button>

                {/* Demo Listen Preview Button */}
                <HelpTooltip text={t('tooltips.demoListen')}>
                  <button
                    type="button"
                    onClick={() => void handleToggleDemoListen()}
                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                      demoListenMode && playing
                        ? 'border-fuchsia-400 bg-fuchsia-500/25 text-fuchsia-200'
                        : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-fuchsia-400/60 hover:text-white'
                    }`}
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    <span>{demoListenMode && playing ? t('learn.stopDemo') : t('learn.listenDemo')}</span>
                  </button>
                </HelpTooltip>

                {/* Prominent 2-mode switch: ARCADE (Flow) vs PRACTICE (Wait Mode) */}
                <div className="flex overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950 text-[11px] font-black">
                  <button
                    type="button"
                    onClick={() => {
                      setWaitMode(false);
                      setBackingDrums(true);
                    }}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 transition ${
                      !waitMode
                        ? 'bg-amber-400 text-zinc-950'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Gamepad2 className="h-3.5 w-3.5" />
                    <span>{t('learn.modeArcade')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWaitMode(true)}
                    className={`px-3 py-1.5 transition ${
                      waitMode
                        ? 'bg-cyan-400 text-zinc-950'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {t('learn.modePractice')}
                  </button>
                </div>

                {/* Backing Drums Groove Toggle */}
                <button
                  type="button"
                  onClick={() => setBackingDrums(!backingDrums)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    backingDrums
                      ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                      : 'border-zinc-700 bg-zinc-950 text-zinc-400'
                  }`}
                >
                  <Drum className="h-3.5 w-3.5" />
                  <span>{t('learn.backingDrums')}</span>
                </button>

                {/* Hand Mode */}
                <div className="flex overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950 text-[11px] font-bold">
                  {(['right', 'left', 'both'] as LearnHandMode[]).map((hm) => (
                    <button
                      key={hm}
                      type="button"
                      onClick={() => {
                        setHandMode(hm);
                        alignVirtualOctaveForSong(activeSong, hm);
                      }}
                      className={`px-2.5 py-1.5 transition ${
                        handMode === hm ? theme.buttonClass : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {t(`learn.hands.${hm}`)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Speed, Auto-Zoom Calibration, VexFlow Toggle */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1">
                  <span className="text-[10px] text-zinc-500">{t('play.chordLabel')}: </span>
                  <span className="font-mono font-black" style={{ color: theme.hex }}>
                    {detectedChord ?? '—'}
                  </span>
                </div>

                <label className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300">
                  <span>{t('learn.speed')}: {speedPercent}%</span>
                  <input
                    type="range"
                    min={40}
                    max={120}
                    step={5}
                    value={speedPercent}
                    onChange={(e) => setSpeedPercent(Number(e.target.value))}
                    className="w-16 accent-cyan-400"
                  />
                </label>

                <select
                  value={String(keyboardSize)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setKeyboardSize(val === 'auto' ? 'auto' : (Number(val) as 25 | 61 | 88));
                  }}
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] font-bold text-zinc-200"
                >
                  <option value="auto">{t('learn.autoZoom')}</option>
                  <option value="25">25 {t('learn.keysUnit')}</option>
                  <option value="61">61 {t('learn.keysUnit')}</option>
                  <option value="88">88 {t('learn.keysUnit')}</option>
                </select>

                <button
                  type="button"
                  onClick={() => setShowVexFlow(!showVexFlow)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                    showVexFlow ? theme.badgeClass : 'border-zinc-700 bg-zinc-950 text-zinc-400'
                  }`}
                >
                  {t('learn.staffToggle')}
                </button>
              </div>
            </div>

            {/* Song Info + Hand Color Legend + A-B Loop Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-black text-zinc-100">{activeSong.title}</span>
                <span className="text-[11px] text-zinc-400">
                  ({activeSong.bpm} BPM • {activeSong.keyLabel})
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-zinc-300">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: theme.hex }} />
                  {t('learn.hands.right')}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-zinc-300">
                  <span className="h-2.5 w-2.5 rounded-sm bg-orange-500" />
                  {t('learn.hands.left')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLoopEnabled(!loopEnabled)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                    loopEnabled
                      ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                      : 'border-zinc-700 bg-zinc-950 text-zinc-400'
                  }`}
                >
                  <Repeat className="h-3 w-3" />
                  <span>{t('learn.abLoop')}</span>
                </button>
                <label className="text-[11px] text-zinc-400">
                  A:
                  <input
                    type="number"
                    min={1}
                    max={totalBars - 1}
                    value={loopStartBar}
                    onChange={(e) =>
                      setLoopStartBar(Math.max(1, Math.min(loopEndBar - 1, Number(e.target.value))))
                    }
                    className="ml-1 w-12 rounded border border-zinc-700 bg-zinc-950 px-1 text-center text-zinc-100"
                  />
                </label>
                <label className="text-[11px] text-zinc-400">
                  B:
                  <input
                    type="number"
                    min={2}
                    max={totalBars}
                    value={loopEndBar}
                    onChange={(e) =>
                      setLoopEndBar(
                        Math.max(loopStartBar + 1, Math.min(totalBars, Number(e.target.value)))
                      )
                    }
                    className="ml-1 w-12 rounded border border-zinc-700 bg-zinc-950 px-1 text-center text-zinc-100"
                  />
                </label>
              </div>
            </div>

            {/* Optional VexFlow Live Staff */}
            {showVexFlow && <VexFlowStaff notes={activeSong.notes} currentBeat={measureBeat} />}

            {/* 60 FPS Arcade Falling Notes Stage */}
            <FallingNotesCanvas
              song={activeSong}
              playing={playing}
              speedPercent={speedPercent}
              handMode={handMode}
              waitMode={waitMode}
              demoListenMode={demoListenMode}
              backingDrums={backingDrums}
              latencyOffsetMs={activeProfile.latencyOffsetMs ?? 0}
              loopEnabled={loopEnabled}
              loopStartBeat={(loopStartBar - 1) * 4}
              loopEndBeat={loopEndBar * 4}
              keyboardSize={keyboardSize}
              virtualMidiEnabled={snap.virtualMidiEnabled}
              virtualOctave={snap.virtualOctave}
              resetToken={resetToken}
              accentColor={theme.hex}
              onMeasureChange={setMeasureBeat}
              onComplete={(r) => void handleComplete(r)}
            />

            {/* Post-Song Arcade Victory Card with 3 Golden Stars & Next Song CTA */}
            {lastResult && (
              <div className="bbs-panel rounded-2xl border-amber-400/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-2xl">
                      {[0, 1, 2].map((s) => (
                        <span
                          key={s}
                          className={
                            s < resultStars
                              ? 'text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.8)]'
                              : 'text-zinc-700'
                          }
                        >
                          ★
                        </span>
                      ))}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <Award className="h-4 w-4 text-amber-400" />
                        <h3 className="text-base font-black text-white">
                          {lastResult.songTitle} — {lastResult.accuracyPercent}%
                        </h3>
                        {lastResult.isNewRecord && (
                          <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase text-zinc-950">
                            {t('learn.newRecord')}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-3 font-mono text-xs text-zinc-300">
                        <span>{t('learn.score')}: {lastResult.score.toLocaleString()}</span>
                        <span>{t('learn.maxCombo')}: x{lastResult.maxCombo}</span>
                        <span className="text-emerald-300">
                          +{Math.max(50, Math.round(lastResult.accuracyPercent * 1.4))} XP
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadLearnScoreCardPng(
                          lastResult,
                          activeProfile.name,
                          getRankForXp(snap.gamification.xp).name,
                          activeProfile.studioTitle,
                          theme.hex
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-500/50 bg-fuchsia-500/15 px-3 py-2 text-xs font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>{t('learn.shareScorePng')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRestart()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t('learn.playAgain')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePlayNextSong()}
                      className={`inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-black uppercase tracking-wider ${theme.buttonClass}`}
                    >
                      <span>{t('learn.nextSong')}</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {lastResult.sections.map((sec) => (
                    <div key={sec.section} className="rounded-xl border border-zinc-800 bg-zinc-950 p-2">
                      <div className="text-[10px] font-bold uppercase text-zinc-400">
                        {t(`learn.sections.${sec.section}`)}
                      </div>
                      <div className="mt-1 text-lg font-black text-cyan-300">{sec.percent}%</div>
                      <div className="text-[10px] text-zinc-500">
                        {sec.hits} / {sec.total}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
