import {
  Check,
  Download,
  FileAudio,
  FileCode2,
  Info,
  Music2,
  Play,
  Radio,
  Redo2,
  Save,
  Share2,
  Sliders,
  Square,
  Trash2,
  Undo2,
  Upload,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HelpTooltip } from '../../components/HelpTooltip';
import { RotaryKnob } from '../../components/RotaryKnob';
import {
  getFrankenKnobValue,
  type ChipArpChord,
  type FrankenChassisId,
  type FrankenKnobPath,
  type MugWaveType,
  type PolyArpMode,
  type PolyArpRate,
  type PolyWaveType,
  type StitchLayerASource,
  type StitchLayerBType,
  type StitchLfoTarget,
} from '../../core/frankensound/types';
import { saveBinaryFile } from '../../core/storage/TauriStorageAdapter';
import { downloadPatchCardPng } from '../../core/viral/patchCard';
import { useProfileStore } from '../../store/useProfileStore';
import { useStudioStore } from '../../store/useStudioStore';
import { OscilloscopeCanvas } from './OscilloscopeCanvas';

interface ChassisVisualTheme {
  id: FrankenChassisId;
  accent: string;
  panelClass: string;
  badgeClass: string;
}

const CHASSIS_THEMES: Readonly<Record<FrankenChassisId, ChassisVisualTheme>> = {
  'mug-61': {
    id: 'mug-61',
    accent: '#f59e0b',
    panelClass:
      'border-amber-700/60 bg-gradient-to-b from-stone-900 via-zinc-950 to-stone-950 shadow-[inset_10px_0_0_#451a03,inset_-10px_0_0_#451a03]',
    badgeClass: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
  },
  'poly-84': {
    id: 'poly-84',
    accent: '#e879f9',
    panelClass:
      'border-fuchsia-500/50 bg-gradient-to-br from-purple-950/60 via-zinc-950 to-cyan-950/40',
    badgeClass: 'border-fuchsia-500/50 bg-fuchsia-500/15 text-fuchsia-300',
  },
  'iron-fx': {
    id: 'iron-fx',
    accent: '#f97316',
    panelClass: 'border-orange-500/50 bg-gradient-to-b from-zinc-900 via-zinc-950 to-neutral-950',
    badgeClass: 'border-orange-500/50 bg-orange-500/15 text-orange-300',
  },
  'chip-8': {
    id: 'chip-8',
    accent: '#4ade80',
    panelClass: 'border-emerald-500/50 bg-gradient-to-b from-emerald-950/50 via-zinc-950 to-zinc-950 font-mono',
    badgeClass: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
  },
  stitch: {
    id: 'stitch',
    accent: '#22d3ee',
    panelClass: 'border-cyan-500/50 bg-gradient-to-r from-cyan-950/40 via-zinc-950 to-violet-950/40',
    badgeClass: 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300',
  },
};

const CHASSIS_ORDER: readonly FrankenChassisId[] = ['mug-61', 'poly-84', 'iron-fx', 'chip-8', 'stitch'];
const MINI_KEYS_NOTES = Array.from({ length: 25 }, (_, i) => 48 + i); // C3..C5
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

function isBlackKey(n: number): boolean {
  const m = n % 12;
  return m === 1 || m === 3 || m === 6 || m === 8 || m === 10;
}

export function FrankensoundView() {
  const { t, i18n } = useTranslation();
  const [chaosPercent, setChaosPercent] = useState(45);
  const [zapFlash, setZapFlash] = useState(false);
  const [tipKey, setTipKey] = useState<string>('franken.tips.default');
  const [patchNameInput, setPatchNameInput] = useState('');
  const [saveFeedback, setSaveFeedback] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);
  const [renderingAudio, setRenderingAudio] = useState<'wav' | 'mp3' | null>(null);
  const [ioStatus, setIoStatus] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [testRiffPlaying, setTestRiffPlaying] = useState(false);
  const riffNoteRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const factoryPatches = useStudioStore((s) => s.factoryFrankenPatches);
  const snap = useStudioStore((s) => s.snapshot);
  const showEnStudioTerms = useStudioStore((s) => s.showEnStudioTerms);

  const selectFrankenChassis = useStudioStore((s) => s.selectFrankenChassis);
  const loadFrankenPatch = useStudioStore((s) => s.loadFrankenPatch);
  const updateFrankenPatch = useStudioStore((s) => s.updateFrankenPatch);
  const setFrankenKnob = useStudioStore((s) => s.setFrankenKnob);
  const zapFrankenPatch = useStudioStore((s) => s.zapFrankenPatch);
  const undoFrankenPatch = useStudioStore((s) => s.undoFrankenPatch);
  const redoFrankenPatch = useStudioStore((s) => s.redoFrankenPatch);
  const saveCurrentFrankenPatch = useStudioStore((s) => s.saveCurrentFrankenPatch);
  const deleteUserFrankenPatch = useStudioStore((s) => s.deleteUserFrankenPatch);
  const toggleMidiLearn = useStudioStore((s) => s.toggleMidiLearn);
  const toggleLaunchpadFrankenFaders = useStudioStore((s) => s.toggleLaunchpadFrankenFaders);
  const exportCurrentFrankenJson = useStudioStore((s) => s.exportCurrentFrankenJson);
  const exportCurrentFrankenMidi = useStudioStore((s) => s.exportCurrentFrankenMidi);
  const exportCurrentFrankenWav = useStudioStore((s) => s.exportCurrentFrankenWav);
  const exportCurrentFrankenMp3 = useStudioStore((s) => s.exportCurrentFrankenMp3);
  const importFrankenPatchText = useStudioStore((s) => s.importFrankenPatchText);
  const importAudioSampleIntoFrankenStitch = useStudioStore(
    (s) => s.importAudioSampleIntoFrankenStitch
  );
  const loadSoundFont = useStudioStore((s) => s.loadSoundFont);
  const noteOn = useStudioStore((s) => s.noteOn);
  const noteOff = useStudioStore((s) => s.noteOff);

  const activeProfile = useProfileStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!
  );

  const patch = snap.activeFrankenPatch;
  const chassisTheme = CHASSIS_THEMES[patch.chassis];
  const useEnTerms = i18n.language.startsWith('en') || showEnStudioTerms;
  const activeNotesSet = useMemo(() => new Set(snap.activeNotes), [snap.activeNotes]);
  const whiteNotes = useMemo(() => MINI_KEYS_NOTES.filter((n) => !isBlackKey(n)), []);
  const blackKeysLayout = useMemo(() => {
    const totalWhites = Math.max(1, whiteNotes.length);
    const items: Array<{ note: number; leftPercent: number; widthPercent: number }> = [];
    for (let idx = 0; idx < whiteNotes.length; idx += 1) {
      const sharpNote = whiteNotes[idx]! + 1;
      if (sharpNote <= 72 && isBlackKey(sharpNote)) {
        items.push({
          note: sharpNote,
          leftPercent: ((idx + 1) / totalWhites) * 100,
          widthPercent: (0.62 / totalWhites) * 100,
        });
      }
    }
    return items;
  }, [whiteNotes]);

  const chassisFactoryPatches = useMemo(
    () => factoryPatches.filter((p) => p.chassis === patch.chassis),
    [factoryPatches, patch.chassis]
  );

  // Built-in looping Test Riff so user hears ZAP IT! & knob tweaks live hands-free
  useEffect(() => {
    if (!testRiffPlaying) {
      if (riffNoteRef.current !== null) {
        noteOff(riffNoteRef.current);
        riffNoteRef.current = null;
      }
      return;
    }
    const riffNotes = [52, 55, 57, 59, 64, 59, 57, 55]; // Catchy E-minor synth/rock riff
    let idx = 0;
    const stepMs = 230;

    const triggerStep = () => {
      if (riffNoteRef.current !== null) {
        noteOff(riffNoteRef.current);
      }
      const nextNote = riffNotes[idx % riffNotes.length]!;
      idx += 1;
      riffNoteRef.current = nextNote;
      void noteOn(nextNote, 106);
    };

    triggerStep();
    const timer = window.setInterval(triggerStep, stepMs);
    return () => {
      window.clearInterval(timer);
      if (riffNoteRef.current !== null) {
        noteOff(riffNoteRef.current);
        riffNoteRef.current = null;
      }
    };
  }, [testRiffPlaying, noteOn, noteOff]);

  const handleZap = () => {
    zapFrankenPatch(chaosPercent);
    setZapFlash(true);
    window.setTimeout(() => setZapFlash(false), 260);
  };

  const handleSave = async () => {
    await saveCurrentFrankenPatch(patchNameInput.trim() || `${patch.name} Lab`);
    setPatchNameInput('');
    setSaveFeedback(true);
    window.setTimeout(() => setSaveFeedback(false), 1500);
  };

  const patchSlug = patch.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'franken-patch';

  const showIoStatus = (kind: 'ok' | 'err', msg: string) => {
    setIoStatus({ kind, msg });
    window.setTimeout(() => {
      setIoStatus((cur) => (cur?.msg === msg ? null : cur));
    }, 4500);
  };

  const handleShareCard = async () => {
    const shareUrl = downloadPatchCardPng(patch, activeProfile.studioTitle);
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // ignore clipboard permission fallback
    }
    setShareFeedback(true);
    window.setTimeout(() => setShareFeedback(false), 2000);
  };

  const handleExportJson = async () => {
    const blob = exportCurrentFrankenJson();
    await saveBinaryFile(`${patchSlug}.bbsfranken`, blob);
  };

  const handleExportMidi = async () => {
    const blob = exportCurrentFrankenMidi();
    await saveBinaryFile(`${patchSlug}.mid`, blob);
  };

  const handleExportWav = async () => {
    setRenderingAudio('wav');
    try {
      const blob = await exportCurrentFrankenWav('riff');
      await saveBinaryFile(`${patchSlug}.wav`, blob);
    } finally {
      setRenderingAudio(null);
    }
  };

  const handleExportMp3 = async () => {
    setRenderingAudio('mp3');
    try {
      const blob = await exportCurrentFrankenMp3('riff');
      await saveBinaryFile(`${patchSlug}.mp3`, blob);
    } finally {
      setRenderingAudio(null);
    }
  };

  const handleImportFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      const lower = file.name.toLowerCase();
      try {
        if (lower.endsWith('.bbsfranken') || lower.endsWith('.json')) {
          const text = await file.text();
          const loaded = importFrankenPatchText(text);
          if (loaded) {
            showIoStatus('ok', t('franken.importSuccess', { name: loaded.name }));
          } else {
            showIoStatus('err', t('franken.importError', { name: file.name }));
          }
        } else if (lower.endsWith('.sf2')) {
          const buf = await file.arrayBuffer();
          const res = await loadSoundFont(file.name, buf);
          showIoStatus(
            res.isValidSf2 ? 'ok' : 'err',
            res.isValidSf2
              ? t('soundhub.sf2Loaded', { name: res.bankName })
              : t('soundhub.sf2Invalid')
          );
        } else if (
          file.type.startsWith('audio/') ||
          /\.(wav|mp3|ogg|flac|m4a|aac|webm)$/i.test(lower)
        ) {
          const buf = await file.arrayBuffer();
          const ok = await importAudioSampleIntoFrankenStitch(file.name, buf);
          showIoStatus(
            ok ? 'ok' : 'err',
            ok
              ? t('franken.importSuccess', { name: file.name })
              : t('franken.importError', { name: file.name })
          );
        } else {
          showIoStatus('err', t('franken.importError', { name: file.name }));
        }
      } catch {
        showIoStatus('err', t('franken.importError', { name: file.name }));
      }
    }
  };

  const renderLabKnob = (
    path: FrankenKnobPath,
    labelKey: string,
    defaultVal: number,
    tipId: string
  ) => {
    const targetId = `franken.${path}`;
    const isLearning = snap.learningTargetId === targetId;
    const mapping = snap.midiLearnMappings.find((m) => m.targetId === targetId);
    const label = t(useEnTerms ? `${labelKey}En` : labelKey, { defaultValue: t(labelKey) });

    return (
      <div
        key={path}
        onMouseEnter={() => setTipKey(`franken.tips.${tipId}`)}
        className="flex flex-col items-center gap-1 rounded-xl border border-zinc-800/80 bg-zinc-950/75 px-2.5 py-2"
      >
        <RotaryKnob
          label={label}
          value={getFrankenKnobValue(patch, path)}
          defaultValue={defaultVal}
          color={chassisTheme.accent}
          size={46}
          onChange={(v) => setFrankenKnob(path, v, false)}
        />
        <button
          type="button"
          onClick={() => toggleMidiLearn(targetId, label)}
          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold transition ${
            isLearning
              ? 'animate-pulse border-amber-400 bg-amber-400/20 text-amber-300'
              : mapping
                ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-500 hover:text-zinc-200'
          }`}
        >
          <Radio className="h-2.5 w-2.5" />
          <span>{isLearning ? 'CC?' : mapping ? `CC${mapping.controller}` : 'MIDI'}</span>
        </button>
      </div>
    );
  };

  return (
    <div className="mx-auto flex max-w-[1920px] flex-col gap-3 p-3">
      {/* TOP CONTROL BAR: 5 Chassis Switcher + Undo/Redo + ZAP IT + Save + Share Patch Card */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CHASSIS_ORDER.map((id) => {
            const active = patch.chassis === id;
            const cTheme = CHASSIS_THEMES[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectFrankenChassis(id)}
                className={`rounded-xl border px-3 py-1.5 text-left transition ${
                  active
                    ? `${cTheme.badgeClass} shadow-md`
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-100'
                }`}
              >
                <div className="text-xs font-black tracking-wider">{id.toUpperCase()}</div>
                <div className="text-[9px] opacity-80">{t(`franken.chassis.${id}.short`)}</div>
              </button>
            );
          })}
        </div>

        {/* Test Riff + ZAP IT! + Chaos Slider + History + Share */}
        <div className="flex flex-wrap items-center gap-2">
          <HelpTooltip text={t('tooltips.testRiff')}>
            <button
              type="button"
              onClick={() => setTestRiffPlaying((p) => !p)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black uppercase tracking-wide transition ${
                testRiffPlaying
                  ? 'border-emerald-400 bg-emerald-500 text-zinc-950 shadow-[0_0_14px_rgba(16,185,129,0.5)]'
                  : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
              }`}
            >
              {testRiffPlaying ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
              <span>{testRiffPlaying ? t('franken.stopRiff') : t('franken.testRiff')}</span>
            </button>
          </HelpTooltip>

          <div className="flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-1.5">
            <span className="text-[10px] font-bold uppercase text-zinc-400">
              {t('franken.chaos')}: {chaosPercent}%
            </span>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={chaosPercent}
              onChange={(e) => setChaosPercent(Number(e.target.value))}
              className="w-20 accent-amber-400"
            />
            <HelpTooltip text={t('tooltips.zapIt')}>
              <button
                type="button"
                onClick={handleZap}
                onMouseEnter={() => setTipKey('franken.tips.zap')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1 text-xs font-black uppercase tracking-wider text-zinc-950 shadow-[0_0_16px_rgba(251,191,36,0.45)] transition hover:bg-amber-300 active:scale-95"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>{t('franken.zapIt')}</span>
              </button>
            </HelpTooltip>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!snap.canUndoFranken}
              onClick={undoFrankenPatch}
              title={t('franken.undo')}
              className="rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!snap.canRedoFranken}
              onClick={redoFrankenPatch}
              title={t('franken.redo')}
              className="rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <HelpTooltip text={t('tooltips.lpFaders')} align="right">
            <button
              type="button"
              onClick={() => toggleLaunchpadFrankenFaders(!snap.launchpadFadersActive)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                snap.launchpadFadersActive
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-zinc-700 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>{t('franken.lpFaders')}</span>
            </button>
          </HelpTooltip>

          <HelpTooltip text={t('tooltips.sharePatchCard')} align="right">
            <button
              type="button"
              onClick={() => void handleShareCard()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-500/50 bg-fuchsia-500/15 px-3 py-1.5 text-[11px] font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/25"
            >
              {shareFeedback ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5" />}
              <span>{shareFeedback ? t('franken.sharedCopied') : t('franken.shareCard')}</span>
            </button>
          </HelpTooltip>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".bbsfranken,.json,.wav,.mp3,.ogg,.flac,.m4a,.sf2,audio/*"
            onChange={(e) => {
              void handleImportFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />

          <HelpTooltip text={t('tooltips.frankenImport')} align="right">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t('franken.importBtn')}</span>
            </button>
          </HelpTooltip>

          <HelpTooltip text={t('tooltips.frankenExportAudio')} align="right">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleExportJson()}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-[10px] font-bold text-zinc-200 hover:bg-zinc-800"
              >
                <FileCode2 className="h-3 w-3" />
                <span>{t('franken.exportJson')}</span>
              </button>
              <button
                type="button"
                disabled={renderingAudio !== null}
                onClick={() => void handleExportWav()}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
              >
                <Download className="h-3 w-3" />
                <span>{renderingAudio === 'wav' ? t('franken.renderingAudio') : t('franken.exportWav')}</span>
              </button>
              <button
                type="button"
                disabled={renderingAudio !== null}
                onClick={() => void handleExportMp3()}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-1.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
              >
                <FileAudio className="h-3 w-3" />
                <span>{renderingAudio === 'mp3' ? t('franken.renderingAudio') : t('franken.exportMp3')}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExportMidi()}
                className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/15 px-2 py-1.5 text-[10px] font-bold text-violet-200 hover:bg-violet-500/25"
              >
                <Music2 className="h-3 w-3" />
                <span>{t('franken.exportMidi')}</span>
              </button>
            </div>
          </HelpTooltip>
        </div>
      </div>

      {ioStatus && (
        <div
          className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
            ioStatus.kind === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
          }`}
        >
          {ioStatus.msg}
        </div>
      )}

      {/* MAIN LAB AREA: Left Patches & Save + Center/Right Chassis Panel & Live Oscilloscope */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left Sidebar: Factory & My Sounds + Save */}
        <aside className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 lg:col-span-3">
          {/* Save to My Sounds */}
          <div className="space-y-1.5 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              {t('franken.saveMySound')}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={patchNameInput}
                onChange={(e) => setPatchNameInput(e.target.value)}
                placeholder={patch.name}
                className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1 text-xs font-black text-zinc-950 hover:bg-cyan-400"
              >
                {saveFeedback ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                <span>{saveFeedback ? t('franken.saved') : t('franken.save')}</span>
              </button>
            </div>
          </div>

          {/* Factory patches for current chassis */}
          <div>
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              {t('franken.factoryPatches')} ({patch.chassis.toUpperCase()})
            </div>
            <div className="space-y-1">
              {chassisFactoryPatches.map((fp) => {
                const selected = fp.id === patch.id;
                return (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() => loadFrankenPatch(fp, true)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                      selected
                        ? chassisTheme.badgeClass
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <span className="truncate font-bold">{fp.name}</span>
                    <span className="text-[9px] uppercase opacity-70">{t(`genres.${fp.genre}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* User Saved Patches ("My Sounds") */}
          <div className="flex-1 overflow-y-auto">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-fuchsia-300">
              {t('play.mySoundsBadge')} ({snap.userFrankenPatches.length})
            </div>
            {snap.userFrankenPatches.length === 0 ? (
              <p className="rounded-lg border border-dashed border-zinc-800 p-3 text-center text-[11px] text-zinc-500">
                {t('franken.noUserPatches')}
              </p>
            ) : (
              <div className="space-y-1">
                {snap.userFrankenPatches.map((up) => (
                  <div
                    key={up.id}
                    className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-xs ${
                      up.id === patch.id
                        ? 'border-fuchsia-400 bg-fuchsia-500/15 text-fuchsia-100'
                        : 'border-zinc-800 bg-zinc-950/60 text-zinc-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadFrankenPatch(up, true)}
                      className="min-w-0 flex-1 truncate text-left font-bold"
                    >
                      {up.name}
                      <span className="ml-1.5 text-[9px] uppercase text-zinc-500">{up.chassis}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteUserFrankenPatch(up.id)}
                      className="rounded p-1 text-zinc-500 hover:text-rose-400"
                      title={t('franken.deletePatch')}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Center/Right: Active Chassis Synth Faceplate + Oscilloscope */}
        <section
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleImportFiles(e.dataTransfer.files);
          }}
          className={`relative flex flex-col gap-3 rounded-2xl border p-4 transition-all lg:col-span-9 ${chassisTheme.panelClass} ${
            zapFlash ? 'ring-4 ring-amber-400/80 brightness-125' : ''
          }`}
        >
          {/* Warning industrial stripe for IRON-FX */}
          {patch.chassis === 'iron-fx' && (
            <div
              className="h-2 w-full rounded-full opacity-80"
              style={{
                background:
                  'repeating-linear-gradient(-45deg, #f97316 0 10px, #18181b 10px 20px)',
              }}
            />
          )}

          {/* Chassis Header + Live Oscilloscope */}
          <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="flex items-center gap-2">
                <span className={`rounded-md border px-2 py-0.5 text-[10px] font-black uppercase ${chassisTheme.badgeClass}`}>
                  {patch.chassis}
                </span>
                <span className="text-xs font-bold text-zinc-400">{t(`franken.chassis.${patch.chassis}.title`)}</span>
              </div>
              <h2 className="mt-1 text-lg font-black tracking-tight text-white">{patch.name}</h2>
              <p className="text-xs text-zinc-400">{t(`franken.chassis.${patch.chassis}.desc`)}</p>
            </div>
            <div className="h-[108px] md:col-span-7">
              <OscilloscopeCanvas accentColor={chassisTheme.accent} height={108} />
            </div>
          </div>

          {/* Chassis-Specific Controls Row */}
          <div className="rounded-xl border border-zinc-800/90 bg-black/35 p-3">
            {patch.chassis === 'mug-61' && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-bold uppercase text-amber-300">
                    {t('franken.controls.osc1')}
                    <select
                      value={patch.params.mug61.osc1Wave}
                      onChange={(e) =>
                        updateFrankenPatch((p) => {
                          p.params.mug61.osc1Wave = e.target.value as MugWaveType;
                          return p;
                        })
                      }
                      className="mt-1 block rounded-lg border border-amber-700/50 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                    >
                      <option value="sawtooth">Sawtooth</option>
                      <option value="fatsawtooth">Fat Saw</option>
                      <option value="square">Square</option>
                      <option value="triangle">Triangle</option>
                    </select>
                  </label>
                  <label className="text-[10px] font-bold uppercase text-amber-300">
                    {t('franken.controls.osc2')}
                    <select
                      value={patch.params.mug61.osc2Wave}
                      onChange={(e) =>
                        updateFrankenPatch((p) => {
                          p.params.mug61.osc2Wave = e.target.value as MugWaveType;
                          return p;
                        })
                      }
                      className="mt-1 block rounded-lg border border-amber-700/50 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                    >
                      <option value="sawtooth">Sawtooth</option>
                      <option value="fatsawtooth">Fat Saw</option>
                      <option value="square">Square</option>
                      <option value="triangle">Triangle</option>
                    </select>
                  </label>
                </div>
                {renderLabKnob('mug61.detune', 'franken.knobs.detune', 0.28, 'detune')}
                {renderLabKnob('mug61.subMix', 'franken.knobs.subMix', 0.45, 'subMix')}
                {renderLabKnob('mug61.glide', 'franken.knobs.glide', 0.12, 'glide')}
              </div>
            )}

            {patch.chassis === 'poly-84' && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-bold uppercase text-fuchsia-300">
                    {t('franken.controls.waveform')}
                    <select
                      value={patch.params.poly84.waveform}
                      onChange={(e) =>
                        updateFrankenPatch((p) => {
                          p.params.poly84.waveform = e.target.value as PolyWaveType;
                          return p;
                        })
                      }
                      className="mt-1 block rounded-lg border border-fuchsia-500/40 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                    >
                      <option value="fatsawtooth">Fat Saw</option>
                      <option value="sawtooth">Saw</option>
                      <option value="pulse">Pulse</option>
                    </select>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateFrankenPatch((p) => {
                          p.params.poly84.arpEnabled = !p.params.poly84.arpEnabled;
                          return p;
                        })
                      }
                      className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase ${
                        patch.params.poly84.arpEnabled
                          ? 'border-fuchsia-400 bg-fuchsia-500/25 text-fuchsia-200'
                          : 'border-zinc-700 bg-zinc-950 text-zinc-400'
                      }`}
                    >
                      ARP {patch.params.poly84.arpEnabled ? t('play.on') : t('play.off')}
                    </button>
                    <select
                      value={patch.params.poly84.arpMode}
                      onChange={(e) =>
                        updateFrankenPatch((p) => {
                          p.params.poly84.arpMode = e.target.value as PolyArpMode;
                          return p;
                        })
                      }
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-[10px] text-zinc-200"
                    >
                      <option value="up">Up</option>
                      <option value="down">Down</option>
                      <option value="upDown">Up/Down</option>
                      <option value="random">Random</option>
                    </select>
                    <select
                      value={patch.params.poly84.arpRate}
                      onChange={(e) =>
                        updateFrankenPatch((p) => {
                          p.params.poly84.arpRate = e.target.value as PolyArpRate;
                          return p;
                        })
                      }
                      className="rounded-lg border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-[10px] text-zinc-200"
                    >
                      <option value="8n">1/8</option>
                      <option value="16n">1/16</option>
                    </select>
                  </div>
                </div>
                {renderLabKnob('poly84.subMix', 'franken.knobs.subMix', 0.3, 'subMix')}
                {renderLabKnob('poly84.chorusDepth', 'franken.knobs.chorus', 0.55, 'chorus')}
              </div>
            )}

            {patch.chassis === 'iron-fx' && (
              <div className="flex flex-wrap items-center gap-2.5">
                {renderLabKnob('ironFx.harmonicity', 'franken.knobs.harmonicity', 0.32, 'harmonicity')}
                {renderLabKnob('ironFx.modIndex', 'franken.knobs.modIndex', 0.48, 'modIndex')}
                {renderLabKnob('ironFx.bitcrushBits', 'franken.knobs.bitcrush', 0.25, 'bitcrush')}
                {renderLabKnob('ironFx.ringMix', 'franken.knobs.ringMod', 0.2, 'ringMod')}
                {renderLabKnob('ironFx.combResonance', 'franken.knobs.comb', 0.35, 'comb')}
                {renderLabKnob('ironFx.noiseLevel', 'franken.knobs.noise', 0.12, 'noise')}
              </div>
            )}

            {patch.chassis === 'chip-8' && (
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-[10px] font-bold uppercase text-emerald-300">
                  {t('franken.controls.chipArp')}
                  <select
                    value={patch.params.chip8.chipArpChord}
                    onChange={(e) =>
                      updateFrankenPatch((p) => {
                        p.params.chip8.chipArpChord = e.target.value as ChipArpChord;
                        return p;
                      })
                    }
                    className="mt-1 block rounded-lg border border-emerald-500/40 bg-zinc-950 px-2 py-1 text-xs text-emerald-200"
                  >
                    <option value="off">{t('play.off')}</option>
                    <option value="minor">Minor (0-3-7)</option>
                    <option value="major">Major (0-4-7)</option>
                    <option value="power">Power (0-7-12)</option>
                    <option value="dim">Dim (0-3-6)</option>
                  </select>
                </label>
                {renderLabKnob('chip8.pulseWidth', 'franken.knobs.pulseWidth', 0.35, 'pulseWidth')}
                {renderLabKnob('chip8.triBassMix', 'franken.knobs.triBass', 0.45, 'triBass')}
                {renderLabKnob('chip8.noiseChannel', 'franken.knobs.noise', 0.18, 'noise')}
                {renderLabKnob('chip8.chipArpSpeed', 'franken.knobs.arpSpeed', 0.65, 'arpSpeed')}
              </div>
            )}

            {patch.chassis === 'stitch' && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <label className="text-[10px] font-bold uppercase text-cyan-300">
                    {t('franken.controls.layerA')}
                    <select
                      value={patch.params.stitch.layerASource}
                      onChange={(e) =>
                        updateFrankenPatch((p) => {
                          p.params.stitch.layerASource = e.target.value as StitchLayerASource;
                          return p;
                        })
                      }
                      className="mt-1 block w-full rounded-lg border border-cyan-500/40 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                    >
                      <option value="haunted-music-box">Haunted Music Box</option>
                      <option value="voxel-felt-piano">Voxel Felt Piano</option>
                      <option value="rock-organ">Rock Hammond Organ</option>
                      <option value="marimba-kalimba">Marimba / Kalimba</option>
                      <option value="mic-sample">{t('franken.controls.micSample')}</option>
                    </select>
                  </label>
                  <label className="text-[10px] font-bold uppercase text-violet-300">
                    {t('franken.controls.layerB')}
                    <select
                      value={patch.params.stitch.layerBType}
                      onChange={(e) =>
                        updateFrankenPatch((p) => {
                          p.params.stitch.layerBType = e.target.value as StitchLayerBType;
                          return p;
                        })
                      }
                      className="mt-1 block w-full rounded-lg border border-violet-500/40 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                    >
                      <option value="fuzz-saw">Fuzz Saw</option>
                      <option value="fm">FM Core</option>
                      <option value="pwm-square">PWM Square</option>
                    </select>
                  </label>
                  <label className="text-[10px] font-bold uppercase text-zinc-300">
                    {t('franken.controls.lfoTarget')}
                    <select
                      value={patch.params.stitch.lfoTarget}
                      onChange={(e) =>
                        updateFrankenPatch((p) => {
                          p.params.stitch.lfoTarget = e.target.value as StitchLfoTarget;
                          return p;
                        })
                      }
                      className="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                    >
                      <option value="filter">{t('franken.knobs.cutoff')}</option>
                      <option value="pitch">{t('play.pitchBend')}</option>
                      <option value="amp">{t('play.masterVolume')}</option>
                    </select>
                  </label>
                </div>
                {renderLabKnob('stitch.abMix', 'franken.knobs.abMix', 0.48, 'abMix')}
                {renderLabKnob('stitch.lfoRate', 'franken.knobs.lfoRate', 0.35, 'lfoRate')}
                {renderLabKnob('stitch.lfoDepth', 'franken.knobs.lfoDepth', 0.32, 'lfoDepth')}
              </div>
            )}
          </div>

          {/* Shared Filter, ADSR Envelope & FX Strip */}
          <div className="flex flex-wrap items-center gap-2">
            {renderLabKnob('common.filterCutoff', 'franken.knobs.cutoff', 0.72, 'cutoff')}
            {renderLabKnob('common.filterResonance', 'franken.knobs.resonance', 0.22, 'resonance')}
            {renderLabKnob('common.attack', 'franken.knobs.attack', 0.04, 'attack')}
            {renderLabKnob('common.decay', 'franken.knobs.decay', 0.35, 'decay')}
            {renderLabKnob('common.sustain', 'franken.knobs.sustain', 0.65, 'sustain')}
            {renderLabKnob('common.release', 'franken.knobs.release', 0.32, 'release')}
            {renderLabKnob('common.drive', 'franken.knobs.drive', 0.2, 'drive')}
            {renderLabKnob('common.delay', 'franken.knobs.delay', 0.16, 'delay')}
            {renderLabKnob('common.reverb', 'franken.knobs.reverb', 0.22, 'reverb')}
          </div>

          {/* Interactive Sound Lab Tips Bar */}
          <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/90 px-3 py-2 text-xs text-zinc-300">
            <Info className="h-4 w-4 shrink-0" style={{ color: chassisTheme.accent }} />
            <span className="font-bold text-zinc-400">{t('franken.tipLabel')}:</span>
            <span>{t(tipKey)}</span>
          </div>

          {/* Built-in Compact Playable Mini-Keyboard (Separate White & Opaque Black Layers) */}
          <div className="relative flex h-24 select-none overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            <div className="relative flex min-w-[540px] flex-1">
              <div className="flex flex-1 h-full">
                {whiteNotes.map((note) => {
                  const active = activeNotesSet.has(note);

                  return (
                    <button
                      key={note}
                      type="button"
                      onPointerDown={() => void noteOn(note, 108)}
                      onPointerUp={() => noteOff(note)}
                      onPointerLeave={() => {
                        if (active) noteOff(note);
                      }}
                      className={`flex flex-1 flex-col items-center justify-end rounded-b-md border border-zinc-800 pb-1 text-[9px] font-bold transition-colors ${
                        active ? 'text-zinc-950' : 'bbs-key-white text-zinc-600'
                      }`}
                      style={active ? { backgroundColor: chassisTheme.accent } : undefined}
                    >
                      <span>{`${NOTE_NAMES[note % 12]}${Math.floor(note / 12) - 1}`}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pointer-events-none absolute inset-0 z-20">
                {blackKeysLayout.map(({ note: sharpNote, leftPercent, widthPercent }) => {
                  const sharpActive = activeNotesSet.has(sharpNote);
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
                      className={`pointer-events-auto absolute top-0 h-[58%] -translate-x-1/2 rounded-b border border-zinc-950 transition-colors ${
                        sharpActive ? 'bbs-key-black-active' : 'bbs-key-black'
                      }`}
                      style={{
                        left: `${leftPercent}%`,
                        width: `${widthPercent}%`,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
