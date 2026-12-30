import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Drum,
  FileMusic,
  Flame,
  GraduationCap,
  Headphones,
  Lightbulb,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  Turtle,
  Upload,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { STARTER_LEARN_SONGS } from '../../assets/songs/songLibrary';
import type { LearnSong, SongChapterId } from '../../assets/songs/types';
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
const VexFlowStaff = lazy(() =>
  import('./VexFlowStaff').then((m) => ({ default: m.VexFlowStaff }))
);

type LearnSubTab = 'path' | 'songs' | 'academy';
type LessonStepMode = 'listen' | 'practice' | 'challenge';

const CHAPTERS: ReadonlyArray<{
  id: SongChapterId;
  color: string;
  badgeClass: string;
  borderClass: string;
}> = [
  {
    id: 1,
    color: '#22d3ee',
    badgeClass: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
    borderClass: 'border-cyan-500/35',
  },
  {
    id: 2,
    color: '#a855f7',
    badgeClass: 'border-purple-400/50 bg-purple-500/15 text-purple-200',
    borderClass: 'border-purple-500/35',
  },
  {
    id: 3,
    color: '#f97316',
    badgeClass: 'border-orange-400/50 bg-orange-500/15 text-orange-200',
    borderClass: 'border-orange-500/35',
  },
  {
    id: 4,
    color: '#ec4899',
    badgeClass: 'border-pink-400/50 bg-pink-500/15 text-pink-200',
    borderClass: 'border-pink-500/35',
  },
  {
    id: 5,
    color: '#facc15',
    badgeClass: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
    borderClass: 'border-amber-500/35',
  },
];

function starsForAccuracy(acc: number): number {
  if (acc >= 90) return 3;
  if (acc >= 75) return 2;
  if (acc >= 50) return 1;
  return 0;
}

export function LearnView() {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState<LearnSubTab>('path');
  const [stageOpen, setStageOpen] = useState(false);
  const [selectedSongId, setSelectedSongId] = useState<string>(STARTER_LEARN_SONGS[0]!.id);
  const [lessonStep, setLessonStep] = useState<LessonStepMode>('practice');
  const [playing, setPlaying] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  // Advanced lesson options (tucked cleanly inside the ⚙ Options drawer)
  const [speedPercent, setSpeedPercent] = useState(100);
  const [handMode, setHandMode] = useState<LearnHandMode>('right');
  const [backingDrums, setBackingDrums] = useState(false);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopStartBar, setLoopStartBar] = useState(1);
  const [loopEndBar, setLoopEndBar] = useState(4);
  const [keyboardSize, setKeyboardSize] = useState<KeyboardCalibSize>('auto');
  const [showVexFlow, setShowVexFlow] = useState(false);
  const [measureBeat, setMeasureBeat] = useState(0);
  const [resetToken, setResetToken] = useState(0);
  const [lastResult, setLastResult] = useState<LearnSessionResult | null>(null);
  const [friendChallengeBeat, setFriendChallengeBeat] = useState<number | null>(null);
  const [challengeCopied, setChallengeCopied] = useState(false);

  // Auto-open viral "?song=...&beat=..." friend challenge links
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem('bbs-learn-challenge');
      if (!raw) return;
      window.sessionStorage.removeItem('bbs-learn-challenge');
      const parsed = JSON.parse(raw) as { songId?: string; beat?: number };
      if (parsed.songId && STARTER_LEARN_SONGS.some((s) => s.id === parsed.songId)) {
        setSelectedSongId(parsed.songId);
        setLessonStep('challenge');
        setStageOpen(true);
        setFriendChallengeBeat(typeof parsed.beat === 'number' ? parsed.beat : 80);
      }
    } catch {
      // ignore malformed challenge payload
    }
  }, []);

  // Library search & MIDI import
  const [searchQuery, setSearchQuery] = useState('');
  const [chapterFilter, setChapterFilter] = useState<number>(0);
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
    () => [...STARTER_LEARN_SONGS, ...snap.importedSongs],
    [snap.importedSongs]
  );

  const activeSong = useMemo(
    () => allSongs.find((s) => s.id === selectedSongId) ?? STARTER_LEARN_SONGS[0]!,
    [allSongs, selectedSongId]
  );

  const detectedChord = useMemo(() => detectChordName(snap.activeNotes), [snap.activeNotes]);
  const totalBars = Math.max(4, Math.ceil(activeSong.totalBeats / 4));

  // Total earned stars across the 20-lesson Duolingo path
  const pathStats = useMemo(() => {
    let earnedStars = 0;
    let completedLessons = 0;
    let nextLesson: LearnSong = STARTER_LEARN_SONGS[0]!;
    let foundNext = false;

    for (const song of STARTER_LEARN_SONGS) {
      const rec = snap.songRecords[song.id];
      const stars = rec ? starsForAccuracy(rec.bestAccuracy) : 0;
      earnedStars += stars;
      if (stars >= 1) {
        completedLessons += 1;
      } else if (!foundNext) {
        nextLesson = song;
        foundNext = true;
      }
    }
    return {
      earnedStars,
      maxStars: STARTER_LEARN_SONGS.length * 3,
      completedLessons,
      totalLessons: STARTER_LEARN_SONGS.length,
      nextLesson,
    };
  }, [snap.songRecords]);

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSongs.filter((s) => {
      if (chapterFilter > 0 && s.chapter !== chapterFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        (s.composer?.toLowerCase().includes(q) ?? false) ||
        s.keyLabel.toLowerCase().includes(q)
      );
    });
  }, [allSongs, chapterFilter, searchQuery]);

  const alignVirtualOctaveForSong = (song: LearnSong, mode: LearnHandMode) => {
    if (!snap.virtualMidiEnabled) return;
    const relevant = song.notes.filter((n) => mode === 'both' || n.hand === mode);
    if (relevant.length === 0) return;
    const minMidi = Math.min(...relevant.map((n) => n.midi));
    const idealOct = Math.max(2, Math.min(5, Math.floor(minMidi / 12) - 1));
    setVirtualOctave(idealOct);
  };

  const openLesson = (song: LearnSong, initialStep: LessonStepMode = 'practice') => {
    const idealHand: LearnHandMode = song.defaultHand ?? 'right';
    setSelectedSongId(song.id);
    setHandMode(idealHand);
    setLessonStep(initialStep);
    setSpeedPercent(100);
    setBackingDrums(initialStep === 'challenge');
    setLoopEnabled(false);
    setOptionsOpen(false);
    setLastResult(null);
    setMeasureBeat(0);
    setResetToken((n) => n + 1);
    setStageOpen(true);
    // Use clean Salamander Concert Grand unless song explicitly asks for Guitar/Organ
    selectPreset(song.recommendedPresetId || 'hd-splendid-grand');
    alignVirtualOctaveForSong(song, idealHand);
    void (async () => {
      if (!snap.audioUnlocked) await unlockAudio();
      setPlaying(true);
    })();
  };

  const switchLessonStep = async (step: LessonStepMode) => {
    if (!snap.audioUnlocked) await unlockAudio();
    setLessonStep(step);
    setBackingDrums(step === 'challenge');
    setLastResult(null);
    setMeasureBeat(0);
    setResetToken((n) => n + 1);
    alignVirtualOctaveForSong(activeSong, handMode);
    setPlaying(true);
  };

  const handleTogglePlayPause = async () => {
    if (!snap.audioUnlocked) await unlockAudio();
    if (!playing && lastResult) {
      setLastResult(null);
      setResetToken((n) => n + 1);
    }
    setPlaying((p) => !p);
  };

  const handleRestart = async () => {
    if (!snap.audioUnlocked) await unlockAudio();
    setLastResult(null);
    setMeasureBeat(0);
    setResetToken((n) => n + 1);
    setPlaying(true);
  };

  const handleNextLesson = () => {
    const idx = allSongs.findIndex((s) => s.id === activeSong.id);
    const next = allSongs[(idx + 1) % allSongs.length];
    if (next) openLesson(next, 'practice');
  };

  const handleComplete = async (res: LearnSessionResult) => {
    setPlaying(false);
    if (lessonStep === 'listen') {
      // Automatically guide user from Step 1 (Listen) -> Step 2 (Practice)!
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
    openLesson(song, 'practice');
  };

  const resultStars = lastResult ? starsForAccuracy(lastResult.accuracyPercent) : 0;

  // =========================================================================
  // FULL-WIDTH CLEAN LESSON STAGE (3-Step Duolingo / Flowkey / Simply Piano)
  // =========================================================================
  if (stageOpen && subTab !== 'academy') {
    const isListen = lessonStep === 'listen';
    const isPractice = lessonStep === 'practice';
    const isChallenge = lessonStep === 'challenge';

    return (
      <div className="mx-auto flex max-w-[1920px] flex-col gap-2.5 p-3">
        {/* Clean Top Lesson Bar: Back + Title + 3 Big Simple Steps + Options */}
        <div className="bbs-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl p-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStageOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:border-cyan-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t('learn.duolingo.backToPath')}</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {activeSong.lessonNumber && (
                  <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-black ${theme.badgeClass}`}>
                    #{activeSong.lessonNumber}
                  </span>
                )}
                <h2 className="truncate text-sm font-black text-zinc-100">{activeSong.title}</h2>
              </div>
              <div className="text-[10px] text-zinc-400">
                {activeSong.composer ? `${activeSong.composer} • ` : ''}
                {activeSong.keyLabel} • {activeSong.bpm} BPM
              </div>
            </div>
          </div>

          {/* THE 3 SIMPLE STEPS (Listen -> Practice Step-by-Step -> Challenge) */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => void switchLessonStep('listen')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black transition ${
                isListen
                  ? 'bg-fuchsia-500 text-zinc-950 shadow'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              <Headphones className="h-3.5 w-3.5" />
              <span>{t('learn.duolingo.step1Listen')}</span>
            </button>
            <button
              type="button"
              onClick={() => void switchLessonStep('practice')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black transition ${
                isPractice
                  ? 'bg-cyan-400 text-zinc-950 shadow'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              <Turtle className="h-3.5 w-3.5" />
              <span>{t('learn.duolingo.step2Practice')}</span>
            </button>
            <button
              type="button"
              onClick={() => void switchLessonStep('challenge')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black transition ${
                isChallenge
                  ? 'bg-amber-400 text-zinc-950 shadow'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>{t('learn.duolingo.step3Challenge')}</span>
            </button>
          </div>

          {/* Play/Pause, Restart & Compact Options Toggle */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleTogglePlayPause()}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black uppercase ${
                playing ? 'bg-rose-500 text-white hover:bg-rose-400' : theme.buttonClass
              }`}
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{playing ? t('learn.pause') : t('learn.play')}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleRestart()}
              title={t('learn.restart')}
              className="rounded-xl border border-zinc-700 bg-zinc-950 p-2 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                optionsOpen
                  ? theme.badgeClass
                  : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{t('learn.duolingo.optionsBtn')}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Advanced Lesson Options Drawer (hidden by default so beginners stay focused!) */}
        {optionsOpen && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/90 px-4 py-2.5 text-xs">
            {/* Hands selector */}
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-zinc-400">{t('learn.duolingo.handLabel')}:</span>
              <div className="flex overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950 text-[11px] font-bold">
                {(['right', 'left', 'both'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setHandMode(m);
                      alignVirtualOctaveForSong(activeSong, m);
                    }}
                    className={`px-2.5 py-1 ${handMode === m ? theme.buttonClass : 'text-zinc-400 hover:text-white'}`}
                  >
                    {t(`learn.hands.${m}`)}
                  </button>
                ))}
              </div>
            </div>

            {/* Speed slider */}
            <label className="flex items-center gap-2 text-zinc-300">
              <span className="font-bold text-zinc-400">{t('learn.speed')}:</span>
              <input
                type="range"
                min={50}
                max={120}
                step={5}
                value={speedPercent}
                onChange={(e) => setSpeedPercent(Number(e.target.value))}
                className="w-24 accent-cyan-400"
              />
              <span className="w-10 font-mono font-bold text-cyan-300">{speedPercent}%</span>
            </label>

            {/* Backing Drums */}
            <button
              type="button"
              onClick={() => setBackingDrums((d) => !d)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold ${
                backingDrums
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-zinc-700 bg-zinc-950 text-zinc-400'
              }`}
            >
              <Drum className="h-3.5 w-3.5" />
              <span>{t('learn.backingDrums')}</span>
            </button>

            {/* A-B Loop */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLoopEnabled((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-bold ${
                  loopEnabled ? theme.badgeClass : 'border-zinc-700 bg-zinc-950 text-zinc-400'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                <span>{t('learn.abLoop')}</span>
              </button>
              {loopEnabled && (
                <>
                  <input
                    type="number"
                    min={1}
                    max={totalBars}
                    value={loopStartBar}
                    onChange={(e) => setLoopStartBar(Math.max(1, Number(e.target.value)))}
                    className="w-12 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-center font-mono text-zinc-100"
                  />
                  <span className="text-zinc-500">–</span>
                  <input
                    type="number"
                    min={loopStartBar + 1}
                    max={totalBars}
                    value={loopEndBar}
                    onChange={(e) => setLoopEndBar(Math.max(loopStartBar + 1, Number(e.target.value)))}
                    className="w-12 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-center font-mono text-zinc-100"
                  />
                </>
              )}
            </div>

            {/* Keyboard Size + VexFlow */}
            <div className="flex items-center gap-2">
              <select
                value={String(keyboardSize)}
                onChange={(e) => {
                  const v = e.target.value;
                  setKeyboardSize(v === 'auto' ? 'auto' : (Number(v) as 25 | 61 | 88));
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
                onClick={() => setShowVexFlow((v) => !v)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                  showVexFlow ? theme.badgeClass : 'border-zinc-700 bg-zinc-950 text-zinc-400'
                }`}
              >
                {t('learn.staffToggle')}
              </button>
            </div>
          </div>
        )}

        {/* Friendly 1-line Teacher Tip + Live Chord Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/90 bg-zinc-900/75 px-3.5 py-2 text-xs text-zinc-200">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              {activeSong.tipKey
                ? t(activeSong.tipKey)
                : t('learn.duolingo.defaultTip')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isListen && (
              <button
                type="button"
                onClick={() => void switchLessonStep('practice')}
                className="rounded-lg bg-cyan-400 px-2.5 py-1 text-[11px] font-black text-zinc-950 hover:bg-cyan-300"
              >
                {t('learn.duolingo.readyToPractice')} →
              </button>
            )}
            {isPractice && (
              <button
                type="button"
                onClick={() => void switchLessonStep('challenge')}
                className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-black text-zinc-950 hover:bg-amber-300"
              >
                {t('learn.duolingo.readyForChallenge')} →
              </button>
            )}
            <span className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
              {t('play.chordLabel')}: {detectedChord ?? '—'}
            </span>
          </div>
        </div>

        {friendChallengeBeat !== null && (
          <div className="flex items-center justify-between rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200">
            <span className="inline-flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-300" />
              {t('learn.challengeBanner', { beat: friendChallengeBeat })}
            </span>
          </div>
        )}

        {/* Optional VexFlow Staff (lazy-loaded 1.4 MB bundle only when toggled ON) */}
        {showVexFlow && (
          <Suspense
            fallback={
              <div className="h-24 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900/60" />
            }
          >
            <VexFlowStaff notes={activeSong.notes} currentBeat={measureBeat} />
          </Suspense>
        )}

        {/* FULL-WIDTH 60 FPS FALLING NOTES & FINGER-NUMBER STAGE */}
        <div className="relative">
          <FallingNotesCanvas
            song={activeSong}
            playing={playing}
            speedPercent={speedPercent}
            handMode={handMode}
            waitMode={isPractice}
            demoListenMode={isListen}
            backingDrums={backingDrums && isChallenge}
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
            onComplete={(res) => void handleComplete(res)}
          />

          {/* DUOLINGO CELEBRATION RESULT OVERLAY */}
          {lastResult && (
            <div className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-zinc-950/88 p-4 backdrop-blur-md">
              <div className="w-full max-w-lg rounded-2xl border border-cyan-400/40 bg-zinc-900 p-5 text-center shadow-2xl">
                <div className="mb-2 flex justify-center gap-2 text-4xl">
                  {[0, 1, 2].map((idx) => (
                    <span
                      key={idx}
                      className={
                        idx < resultStars
                          ? 'text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.75)]'
                          : 'text-zinc-700'
                      }
                    >
                      ★
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-2">
                  <Award className="h-5 w-5 text-amber-400" />
                  <h3 className="text-lg font-black text-white">
                    {isPractice
                      ? t('learn.duolingo.practiceDoneTitle')
                      : t('learn.duolingo.challengeDoneTitle')}
                  </h3>
                  {lastResult.isNewRecord && (
                    <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black text-zinc-950">
                      {t('learn.newRecord')}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-zinc-400">{lastResult.songTitle}</p>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-2.5">
                    <div className="text-xl font-black text-emerald-300">
                      {lastResult.accuracyPercent}%
                    </div>
                    <div className="text-[10px] font-bold uppercase text-zinc-500">
                      {t('learn.duolingo.accuracy')}
                    </div>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-2.5">
                    <div className="text-xl font-black text-cyan-300">
                      {lastResult.score.toLocaleString()}
                    </div>
                    <div className="text-[10px] font-bold uppercase text-zinc-500">
                      {t('learn.score')}
                    </div>
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-2.5">
                    <div className="text-xl font-black text-amber-300">
                      {lastResult.maxCombo}x
                    </div>
                    <div className="text-[10px] font-bold uppercase text-zinc-500">
                      {t('learn.maxCombo')}
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {isPractice ? (
                    <button
                      type="button"
                      onClick={() => void switchLessonStep('challenge')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black uppercase text-zinc-950 shadow-lg hover:bg-amber-300"
                    >
                      <Flame className="h-4 w-4" />
                      <span>{t('learn.duolingo.tryChallengeNow')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleNextLesson}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-black uppercase shadow-lg ${theme.buttonClass}`}
                    >
                      <span>{t('learn.nextSong')}</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleRestart()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{t('learn.playAgain')}</span>
                  </button>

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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/15 px-3.5 py-2.5 text-xs font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{t('learn.shareScorePng')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const url = `https://bbs.petrhroch.cz/?song=${encodeURIComponent(activeSong.id)}&beat=${lastResult.accuracyPercent}`;
                      void navigator.clipboard?.writeText(url);
                      setChallengeCopied(true);
                      window.setTimeout(() => setChallengeCopied(false), 2500);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>
                      {challengeCopied ? t('learn.challengeCopied') : t('learn.challengeFriend')}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // MAIN LEARN HUB: 1) DUOLINGO PATH  2) ALL SONGS & .MID  3) MIDI ACADEMY
  // =========================================================================
  return (
    <div className="mx-auto max-w-[1600px] space-y-4 p-3">
      {/* Top Sub-Navigation + Duolingo Motivation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('path')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-black uppercase tracking-wider transition ${
              subTab === 'path'
                ? `${theme.buttonClass} border-transparent shadow`
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>{t('learn.duolingo.pathTab')}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('songs')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-black uppercase tracking-wider transition ${
              subTab === 'songs'
                ? `${theme.buttonClass} border-transparent shadow`
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>
              {t('learn.songLibrary')} ({allSongs.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('academy')}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-black uppercase tracking-wider transition ${
              subTab === 'academy'
                ? `${theme.buttonClass} border-transparent shadow`
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span>
              {t('academy.tabTitle')} ({snap.gamification.completedMissionIds.length}/8)
            </span>
          </button>
        </div>

        {/* Gamified Progress Stats */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-amber-200">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>
              {pathStats.earnedStars} / {pathStats.maxStars}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-xl border border-orange-500/35 bg-orange-500/15 px-3 py-1.5 text-orange-200">
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            <span>{t('gamification.streak', { days: snap.gamification.streakDays })}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 text-cyan-200">
            <Trophy className="h-3.5 w-3.5" />
            <span>{snap.gamification.xp} XP</span>
          </span>
        </div>
      </div>

      {/* TAB 3: MIDI & SOUND ACADEMY */}
      {subTab === 'academy' && <MidiAcademyPanel />}

      {/* TAB 1: MUSIC DUOLINGO PATH (5 Chapters / 20 Step-by-Step Famous Melodies) */}
      {subTab === 'path' && (
        <div className="space-y-5">
          {/* Hero Continue Learning Banner */}
          <div className="bbs-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-500/35 bg-gradient-to-r from-cyan-950/50 via-zinc-900 to-fuchsia-950/40 p-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-cyan-200">
                <Sparkles className="h-3 w-3" />
                <span>{t('learn.duolingo.heroBadge')}</span>
              </div>
              <h2 className="text-xl font-black text-white">{t('learn.duolingo.heroTitle')}</h2>
              <p className="max-w-2xl text-xs text-zinc-300">{t('learn.duolingo.heroDesc')}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openLesson(pathStats.nextLesson, 'practice')}
                className={`inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-black uppercase tracking-wider shadow-lg transition hover:scale-[1.02] ${theme.buttonClass}`}
              >
                <Play className="h-4 w-4 fill-current" />
                <span>
                  {t('learn.duolingo.continueBtn', {
                    num: pathStats.nextLesson.lessonNumber ?? 1,
                    title: pathStats.nextLesson.title,
                  })}
                </span>
              </button>
            </div>
          </div>

          {/* 5 Curriculum Chapters */}
          <div className="space-y-4">
            {CHAPTERS.map((chap) => {
              const songs = STARTER_LEARN_SONGS.filter((s) => s.chapter === chap.id);
              const chapStars = songs.reduce((sum, s) => {
                const rec = snap.songRecords[s.id];
                return sum + (rec ? starsForAccuracy(rec.bestAccuracy) : 0);
              }, 0);

              return (
                <section
                  key={chap.id}
                  className={`rounded-2xl border bg-zinc-900/75 p-4 ${chap.borderClass}`}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`rounded-lg border px-2.5 py-1 text-xs font-black uppercase ${chap.badgeClass}`}
                      >
                        {t('learn.duolingo.chapterLabel', { num: chap.id })}
                      </span>
                      <div>
                        <h3 className="text-sm font-black text-white">
                          {t(`learn.chapters.c${chap.id}.title`)}
                        </h3>
                        <p className="text-[11px] text-zinc-400">
                          {t(`learn.chapters.c${chap.id}.desc`)}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
                      ★ {chapStars} / {songs.length * 3}
                    </span>
                  </div>

                  {/* 4 Bite-Sized Lesson Cards in Row */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {songs.map((song) => {
                      const rec = snap.songRecords[song.id];
                      const stars = rec ? starsForAccuracy(rec.bestAccuracy) : 0;
                      const isNext = song.id === pathStats.nextLesson.id;

                      return (
                        <div
                          key={song.id}
                          className={`group flex flex-col justify-between rounded-xl border p-3 transition ${
                            isNext
                              ? 'border-cyan-400 bg-zinc-800/90 shadow-[0_0_20px_rgba(34,211,238,0.18)]'
                              : stars >= 1
                                ? 'border-emerald-500/40 bg-zinc-950/85 hover:border-emerald-400'
                                : 'border-zinc-800 bg-zinc-950/75 hover:border-zinc-600'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black text-zinc-950"
                                style={{ backgroundColor: stars >= 1 ? '#34d399' : chap.color }}
                              >
                                {stars >= 1 ? (
                                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                                ) : (
                                  song.lessonNumber
                                )}
                              </span>

                              <div className="flex gap-0.5 text-sm">
                                {[0, 1, 2].map((s) => (
                                  <span
                                    key={s}
                                    className={s < stars ? 'text-amber-400' : 'text-zinc-700'}
                                  >
                                    ★
                                  </span>
                                ))}
                              </div>
                            </div>

                            <h4 className="mt-2 text-xs font-black text-zinc-100">{song.title}</h4>
                            <p className="text-[10px] text-zinc-400">
                              {song.composer} • {song.keyLabel} • {song.bpm} BPM
                            </p>
                          </div>

                          <div className="mt-3 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openLesson(song, 'practice')}
                              className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-black transition ${
                                isNext
                                  ? theme.buttonClass
                                  : 'bg-zinc-800 text-zinc-100 hover:bg-cyan-400 hover:text-zinc-950'
                              }`}
                            >
                              <Play className="h-3 w-3 fill-current" />
                              <span>
                                {stars >= 1
                                  ? t('learn.duolingo.replayLesson')
                                  : t('learn.duolingo.startLesson')}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openLesson(song, 'listen')}
                              title={t('learn.listenDemo')}
                              className="rounded-lg border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-300 hover:border-fuchsia-400 hover:text-fuchsia-200"
                            >
                              <Headphones className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: ALL SONGS + DRAG & DROP CUSTOM .MID IMPORT */}
      {subTab === 'songs' && (
        <div className="space-y-3">
          <div className="bbs-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('learn.duolingo.searchSongs')}
                  className="w-56 rounded-xl border border-zinc-700 bg-zinc-950 py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setChapterFilter(0)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                    chapterFilter === 0 ? theme.badgeClass : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                  }`}
                >
                  {t('genres.all')}
                </button>
                {CHAPTERS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setChapterFilter(c.id)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                      chapterFilter === c.id ? c.badgeClass : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                    }`}
                  >
                    {t('learn.duolingo.chapterLabel', { num: c.id })}
                  </button>
                ))}
              </div>
            </div>

            {/* Drag & Drop .MID Importer for any modern Pop/Rock/Film hit */}
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file) void handleMidiFile(file);
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-cyan-500/50 bg-cyan-500/10 px-3 py-1.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/20"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t('learn.dropMidi')}</span>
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
          </div>

          <p className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3.5 py-2 text-[11px] text-zinc-400">
            {t('learn.duolingo.midiImportHint')}
          </p>

          {importError && <div className="text-xs font-bold text-rose-400">{importError}</div>}

          {midiPreview && (
            <div className="space-y-2 rounded-xl border border-cyan-500/40 bg-zinc-950 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-cyan-300">
                <FileMusic className="h-4 w-4" />
                <span>{midiPreview.fileName}</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="text-zinc-400">
                  {t('learn.rightTrack')}
                  <select
                    value={importRightIdx}
                    onChange={(e) => setImportRightIdx(Number(e.target.value))}
                    className="mt-1 w-full rounded bg-zinc-900 p-1.5 text-zinc-100"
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
                    className="mt-1 w-full rounded bg-zinc-900 p-1.5 text-zinc-100"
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
                  className={`rounded-lg px-4 py-1.5 text-xs font-black ${theme.buttonClass}`}
                >
                  {t('learn.importSave')}
                </button>
                <button
                  type="button"
                  onClick={() => setMidiPreview(null)}
                  className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400"
                >
                  {t('learn.cancel')}
                </button>
              </div>
            </div>
          )}

          {/* Song Grid */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredSongs.map((song) => {
              const rec = snap.songRecords[song.id];
              const stars = rec ? starsForAccuracy(rec.bestAccuracy) : 0;
              return (
                <div
                  key={song.id}
                  className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/75 p-3 transition hover:border-cyan-500/50"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black text-zinc-100">{song.title}</span>
                      <div className="flex items-center gap-1">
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
                    <div className="mt-0.5 text-[10px] text-zinc-400">
                      {song.composer ? `${song.composer} • ` : ''}
                      {song.keyLabel} • {song.bpm} BPM
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex gap-0.5 text-xs">
                      {[0, 1, 2].map((s) => (
                        <span key={s} className={s < stars ? 'text-amber-400' : 'text-zinc-700'}>
                          ★
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => openLesson(song, 'listen')}
                        className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[10px] font-bold text-zinc-300 hover:text-fuchsia-200"
                      >
                        {t('learn.listenDemo')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openLesson(song, 'practice')}
                        className={`rounded-lg px-3 py-1 text-[10px] font-black ${theme.buttonClass}`}
                      >
                        {t('learn.play')}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
