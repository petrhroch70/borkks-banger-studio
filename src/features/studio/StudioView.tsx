import {
  Archive,
  Circle,
  Download,
  FileAudio,
  FileCode2,
  FolderPlus,
  Grid3x3,
  Mic,
  Music2,
  Play,
  Save,
  Square,
  Trash2,
  Upload,
  Volume2,
  Zap,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HelpTooltip } from '../../components/HelpTooltip';
import type { StudioQuantizeMode } from '../../core/audio/StudioEngine';
import { saveBinaryFile } from '../../core/storage/TauriStorageAdapter';
import { ACCENT_THEMES, useProfileStore } from '../../store/useProfileStore';
import { useStudioStore } from '../../store/useStudioStore';
import { MicSamplerPanel } from './MicSamplerPanel';
import { MiniPianoRoll } from './MiniPianoRoll';

export function StudioView() {
  const { t } = useTranslation();
  const [bottomPanel, setBottomPanel] = useState<'pianoroll' | 'sampler'>('pianoroll');
  const [exportingWav, setExportingWav] = useState(false);
  const [exportingMp3, setExportingMp3] = useState(false);
  const [exportingStems, setExportingStems] = useState(false);
  const [ioStatus, setIoStatus] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const presets = useStudioStore((s) => s.presets);
  const snap = useStudioStore((s) => s.snapshot);
  const studio = snap.studio;

  const toggleStudioPlay = useStudioStore((s) => s.toggleStudioPlay);
  const triggerStudioRecordCountIn = useStudioStore((s) => s.triggerStudioRecordCountIn);
  const stopStudio = useStudioStore((s) => s.stopStudio);
  const setStudioBpm = useStudioStore((s) => s.setStudioBpm);
  const setStudioLoopBars = useStudioStore((s) => s.setStudioLoopBars);
  const setStudioMetronome = useStudioStore((s) => s.setStudioMetronome);
  const setStudioQuantize = useStudioStore((s) => s.setStudioQuantize);
  const setStudioProjectName = useStudioStore((s) => s.setStudioProjectName);
  const selectStudioClipSlot = useStudioStore((s) => s.selectStudioClipSlot);
  const toggleStudioClipLaunch = useStudioStore((s) => s.toggleStudioClipLaunch);
  const launchStudioScene = useStudioStore((s) => s.launchStudioScene);
  const updateStudioTrack = useStudioStore((s) => s.updateStudioTrack);
  const loadHostPlugin = useStudioStore((s) => s.loadHostPlugin);
  const loadStudioProject = useStudioStore((s) => s.loadStudioProject);
  const createNewStudioProject = useStudioStore((s) => s.createNewStudioProject);
  const saveCurrentStudioProject = useStudioStore((s) => s.saveCurrentStudioProject);
  const deleteStudioProject = useStudioStore((s) => s.deleteStudioProject);
  const exportStudioWav = useStudioStore((s) => s.exportStudioWav);
  const exportStudioMp3 = useStudioStore((s) => s.exportStudioMp3);
  const exportStudioMidi = useStudioStore((s) => s.exportStudioMidi);
  const exportStudioProjectJson = useStudioStore((s) => s.exportStudioProjectJson);
  const exportStudioStemsZip = useStudioStore((s) => s.exportStudioStemsZip);
  const importStudioMidiFile = useStudioStore((s) => s.importStudioMidiFile);
  const importStudioProjectFile = useStudioStore((s) => s.importStudioProjectFile);
  const importUserAudioToSoundBank = useStudioStore((s) => s.importUserAudioToSoundBank);
  const loadSoundFont = useStudioStore((s) => s.loadSoundFont);
  const setStudioTrackCount = useStudioStore((s) => s.setStudioTrackCount);
  const setStudioLaunchpadBank = useStudioStore((s) => s.setStudioLaunchpadBank);
  const generateInstantStudioBanger = useStudioStore((s) => s.generateInstantStudioBanger);
  const isFeatureAllowed = useStudioStore((s) => s.isFeatureAllowed);

  const groupedPresets = useMemo(() => {
    return {
      userSamples: presets.filter((p) => p.id.startsWith('user-smp-')),
      customFranken: presets.filter((p) => p.id.startsWith('franken-')),
      drums: presets.filter((p) => p.category === 'drums' && !p.id.startsWith('user-smp-')),
      pianoKeys: presets.filter(
        (p) =>
          p.category === 'piano-keys' &&
          !p.id.startsWith('user-smp-') &&
          !p.id.startsWith('franken-')
      ),
      guitarBass: presets.filter(
        (p) =>
          p.category === 'guitar-bass' &&
          !p.id.startsWith('user-smp-') &&
          !p.id.startsWith('franken-')
      ),
      orchestra: presets.filter(
        (p) =>
          p.category === 'orchestra' &&
          !p.id.startsWith('user-smp-') &&
          !p.id.startsWith('franken-')
      ),
      synths: presets.filter(
        (p) =>
          p.category === 'pixel-synth' &&
          !p.id.startsWith('user-smp-') &&
          !p.id.startsWith('franken-')
      ),
    };
  }, [presets]);

  const showStatus = (kind: 'ok' | 'err', msg: string) => {
    setIoStatus({ kind, msg });
    window.setTimeout(() => {
      setIoStatus((cur) => (cur?.msg === msg ? null : cur));
    }, 4500);
  };

  const activeProfile = useProfileStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!
  );
  const theme = ACCENT_THEMES[activeProfile.accent];
  const midiInputs = snap.devices.filter((d) => d.direction === 'input');

  const can16Tracks = isFeatureAllowed('pro.studio_unlimited_tracks');
  const canStems = isFeatureAllowed('pro.stems_export');
  const is16TrackMode = studio.project.tracks.length >= 16;

  const projectSlug = studio.project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'banger';

  const handleExportWav = async () => {
    setExportingWav(true);
    try {
      const blob = await exportStudioWav(2);
      await saveBinaryFile(`${projectSlug}.wav`, blob);
    } finally {
      setExportingWav(false);
    }
  };

  const handleExportMp3 = async () => {
    setExportingMp3(true);
    try {
      const blob = await exportStudioMp3(2);
      await saveBinaryFile(`${projectSlug}.mp3`, blob);
    } finally {
      setExportingMp3(false);
    }
  };

  const handleExportMidi = async () => {
    const blob = exportStudioMidi(2);
    await saveBinaryFile(`${projectSlug}.mid`, blob);
  };

  const handleExportProj = async () => {
    const blob = exportStudioProjectJson();
    await saveBinaryFile(`${projectSlug}.bbsproj`, blob);
  };

  const handleExportStems = async () => {
    if (!canStems) return;
    setExportingStems(true);
    try {
      const blob = await exportStudioStemsZip(2);
      await saveBinaryFile(`${projectSlug}-stems.zip`, blob);
    } finally {
      setExportingStems(false);
    }
  };

  const handleImportFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      const lower = file.name.toLowerCase();
      try {
        if (lower.endsWith('.mid') || lower.endsWith('.midi')) {
          const buf = await file.arrayBuffer();
          await importStudioMidiFile(file.name, buf);
          showStatus('ok', t('studio.importSuccess', { name: file.name }));
        } else if (lower.endsWith('.bbsproj') || lower.endsWith('.json')) {
          const text = await file.text();
          const ok = await importStudioProjectFile(text);
          if (ok) {
            showStatus('ok', t('studio.importSuccess', { name: file.name }));
          } else {
            showStatus('err', t('studio.importError', { name: file.name }));
          }
        } else if (lower.endsWith('.sf2')) {
          const buf = await file.arrayBuffer();
          const res = await loadSoundFont(file.name, buf);
          showStatus(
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
          const created = await importUserAudioToSoundBank(file.name, buf);
          if (created) {
            updateStudioTrack(studio.selectedTrackIndex, { instrumentId: created.id });
            showStatus('ok', t('studio.importSuccess', { name: created.name }));
          } else {
            showStatus('err', t('studio.importError', { name: file.name }));
          }
        } else {
          showStatus('err', t('studio.importError', { name: file.name }));
        }
      } catch {
        showStatus('err', t('studio.importError', { name: file.name }));
      }
    }
  };

  return (
    <div className="mx-auto flex max-w-[1920px] flex-col gap-3 p-3">
      {/* Top Transport, Project Manager & WAV Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleStudioPlay()}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black uppercase ${
              studio.isPlaying ? 'bg-emerald-500 text-zinc-950' : theme.buttonClass
            }`}
          >
            {studio.isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{studio.isPlaying ? t('studio.stop') : t('studio.play')}</span>
          </button>

          <button
            type="button"
            onClick={() => void triggerStudioRecordCountIn()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-black uppercase ${
              studio.isRecording || studio.countInBeat > 0
                ? 'animate-pulse border-rose-400 bg-rose-500 text-white'
                : 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
            }`}
          >
            <Circle className="h-3.5 w-3.5 fill-current" />
            <span>
              {studio.countInBeat > 0
                ? `${t('studio.countIn')} ${studio.countInBeat}`
                : studio.isRecording
                  ? t('studio.recording')
                  : t('studio.record')}
            </span>
          </button>

          <button
            type="button"
            onClick={stopStudio}
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
          >
            {t('studio.stopAll')}
          </button>

          <HelpTooltip text={t('tooltips.instantBanger')}>
            <button
              type="button"
              onClick={() => void generateInstantStudioBanger()}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-black uppercase text-zinc-950 shadow-[0_0_14px_rgba(251,191,36,0.35)] transition hover:bg-amber-300 active:scale-95"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>{t('studio.instantBanger')}</span>
            </button>
          </HelpTooltip>

          <label className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-300">
            <span className="font-mono font-bold text-cyan-300">{studio.project.bpm} BPM</span>
            <input
              type="range"
              min={60}
              max={220}
              step={1}
              value={studio.project.bpm}
              onChange={(e) => setStudioBpm(Number(e.target.value))}
              className="w-20 accent-cyan-400"
            />
          </label>

          <button
            type="button"
            onClick={() => setStudioMetronome(!studio.project.metronomeEnabled)}
            className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold ${
              studio.project.metronomeEnabled
                ? theme.badgeClass
                : 'border-zinc-700 bg-zinc-950 text-zinc-400'
            }`}
          >
            {t('studio.metronome')}
          </button>

          <HelpTooltip text={t('tooltips.quantize')}>
            <select
              value={studio.project.quantize}
              onChange={(e) => setStudioQuantize(e.target.value as StudioQuantizeMode)}
              className="rounded-xl border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs font-bold text-zinc-200"
            >
              <option value="off">{t('studio.quantizeOff')}</option>
              <option value="1/8">{t('studio.quantize8')}</option>
              <option value="1/16">{t('studio.quantize16')}</option>
            </select>
          </HelpTooltip>

          <select
            value={studio.project.loopBars}
            onChange={(e) => setStudioLoopBars(Number(e.target.value) as 1 | 2 | 4 | 8)}
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs font-bold text-zinc-200"
          >
            {[1, 2, 4, 8].map((b) => (
              <option key={b} value={b}>
                {b} {t('studio.barsUnit')}
              </option>
            ))}
          </select>
        </div>

        {/* Project Selector, Save & WAV Export */}
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={studio.project.id}
            onChange={(e) => loadStudioProject(e.target.value)}
            className="max-w-[170px] rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs font-bold text-zinc-100"
          >
            {snap.savedStudioProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={studio.project.name}
            onChange={(e) => setStudioProjectName(e.target.value)}
            className="w-36 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-100"
          />

          <button
            type="button"
            onClick={() => createNewStudioProject(t('studio.newProjectDefault'))}
            title={t('studio.newProject')}
            className="rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-zinc-300 hover:bg-zinc-800"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void saveCurrentStudioProject()}
            className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 text-xs font-black text-zinc-950 hover:bg-cyan-400"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{t('studio.saveProject')}</span>
          </button>

          <button
            type="button"
            onClick={() => void deleteStudioProject(studio.project.id)}
            title={t('studio.deleteProject')}
            className="rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-zinc-400 hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            disabled={!can16Tracks && !is16TrackMode}
            onClick={() => setStudioTrackCount(is16TrackMode ? 8 : 16)}
            className={`rounded-xl border px-2.5 py-1.5 text-xs font-black transition disabled:opacity-40 ${
              is16TrackMode
                ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                : 'border-zinc-700 bg-zinc-950 text-zinc-300'
            }`}
          >
            {is16TrackMode ? '16 PRO' : '8 / 16 PRO'}
          </button>

          {is16TrackMode && (
            <div className="flex overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950 text-[10px] font-black">
              <button
                type="button"
                onClick={() => setStudioLaunchpadBank('A')}
                className={`px-2 py-1.5 ${
                  studio.launchpadBank === 'A' ? theme.buttonClass : 'text-zinc-400'
                }`}
              >
                {t('studio.bankA')}
              </button>
              <button
                type="button"
                onClick={() => setStudioLaunchpadBank('B')}
                className={`px-2 py-1.5 ${
                  studio.launchpadBank === 'B' ? theme.buttonClass : 'text-zinc-400'
                }`}
              >
                {t('studio.bankB')}
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".mid,.midi,.bbsproj,.json,.wav,.mp3,.ogg,.flac,.m4a,.sf2,audio/*"
            onChange={(e) => {
              void handleImportFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />

          <HelpTooltip text={t('tooltips.studioImport')} align="right">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-black text-cyan-200 hover:bg-cyan-500/25"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t('studio.importBtn')}</span>
            </button>
          </HelpTooltip>

          <button
            type="button"
            disabled={exportingWav}
            onClick={() => void handleExportWav()}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/20 px-2.5 py-1.5 text-xs font-black text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exportingWav ? t('studio.exportingWav') : t('studio.exportWav')}</span>
          </button>

          <HelpTooltip text={t('tooltips.studioExportMp3')} align="right">
            <button
              type="button"
              disabled={exportingMp3}
              onClick={() => void handleExportMp3()}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-black text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <FileAudio className="h-3.5 w-3.5" />
              <span>{exportingMp3 ? '...' : t('studio.exportMp3')}</span>
            </button>
          </HelpTooltip>

          <HelpTooltip text={t('tooltips.studioExportMidi')} align="right">
            <button
              type="button"
              onClick={() => void handleExportMidi()}
              className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1.5 text-xs font-black text-violet-200 hover:bg-violet-500/25"
            >
              <Music2 className="h-3.5 w-3.5" />
              <span>{t('studio.exportMidi')}</span>
            </button>
          </HelpTooltip>

          <HelpTooltip text={t('tooltips.studioExportProj')} align="right">
            <button
              type="button"
              onClick={() => void handleExportProj()}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>{t('studio.exportProj')}</span>
            </button>
          </HelpTooltip>

          <button
            type="button"
            disabled={exportingStems || !canStems}
            onClick={() => void handleExportStems()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-2.5 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>{exportingStems ? t('studio.exportingStems') : t('studio.exportStems')}</span>
          </button>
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

      {/* 8-TRACK x 4-SCENE CLIP LAUNCHER GRID (Mirrored 1:1 to Launchpad Mini MK3) */}
      <section
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleImportFiles(e.dataTransfer.files);
        }}
        className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3"
      >
        <div className="min-w-[1040px]">
          <div className="grid grid-cols-9 gap-2">
            {/* Active Bank 8 Track Columns (1-8 or 9-16) */}
            {(is16TrackMode && studio.launchpadBank === 'B'
              ? studio.project.tracks.slice(8, 16)
              : studio.project.tracks.slice(0, 8)
            ).map((track) => (
              <div
                key={track.id}
                className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/80 p-2"
              >
                {/* Track Header */}
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: track.colorHex }}
                  />
                  <span className="truncate text-[11px] font-black text-zinc-100">
                    {t(track.nameKey)}
                  </span>
                </div>

                {/* 4 Scene Clips */}
                {track.clips.map((clip, sceneIdx) => {
                  const hasNotes = clip.notes.length > 0;
                  const isActive = track.activeClipIndex === sceneIdx;
                  const isSelected =
                    studio.selectedTrackIndex === track.index &&
                    studio.selectedClipIndex === sceneIdx;
                  const isRec = studio.isRecording && isSelected;

                  return (
                    <div key={clip.id} className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => void toggleStudioClipLaunch(track.index, sceneIdx)}
                        className={`flex flex-1 items-center justify-between rounded-lg border px-2 py-2 text-[10px] font-bold transition ${
                          isRec
                            ? 'animate-pulse border-rose-400 bg-rose-500/35 text-white'
                            : isActive && studio.isPlaying
                              ? 'border-white/70 text-zinc-950 shadow-md'
                              : hasNotes
                                ? 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500'
                                : 'border-zinc-800/80 bg-zinc-950 text-zinc-600 hover:border-zinc-700'
                        }`}
                        style={
                          isActive && studio.isPlaying && !isRec
                            ? { backgroundColor: track.colorHex }
                            : hasNotes && !isRec
                              ? { borderLeftColor: track.colorHex, borderLeftWidth: 3 }
                              : undefined
                        }
                      >
                        <span className="truncate">
                          {hasNotes ? `${clip.notes.length}♪` : `S${sceneIdx + 1}`}
                        </span>
                        <Play className="h-2.5 w-2.5 shrink-0 opacity-75" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          selectStudioClipSlot(track.index, sceneIdx);
                          setBottomPanel('pianoroll');
                        }}
                        title={t('studio.editClip')}
                        className={`rounded-lg border px-1.5 text-[9px] font-black ${
                          isSelected
                            ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-200'
                        }`}
                      >
                        ED
                      </button>
                    </div>
                  );
                })}

                {/* Track Instrument + Multi-MIDI Input + Mixer */}
                <div className="mt-1 space-y-1 border-t border-zinc-800 pt-1.5">
                  <select
                    value={track.instrumentId}
                    onChange={(e) =>
                      updateStudioTrack(track.index, { instrumentId: e.target.value })
                    }
                    className="w-full rounded bg-zinc-900 px-1 py-0.5 text-[9px] text-zinc-200"
                  >
                    <optgroup label={t('studio.groups.special')}>
                      <option value="franken-active">FRANKENSOUND</option>
                      <option value="mic-sampler">MIC SAMPLER</option>
                      {groupedPresets.customFranken.map((p) => (
                        <option key={p.id} value={p.id}>
                          ★ {p.name}
                        </option>
                      ))}
                    </optgroup>
                    {groupedPresets.userSamples.length > 0 && (
                      <optgroup label={t('studio.groups.userSamples')}>
                        {groupedPresets.userSamples.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label={t('studio.groups.drums')}>
                      {groupedPresets.drums.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={t('studio.groups.pianoKeys')}>
                      {groupedPresets.pianoKeys.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={t('studio.groups.guitarBass')}>
                      {groupedPresets.guitarBass.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={t('studio.groups.orchestra')}>
                      {groupedPresets.orchestra.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={t('studio.groups.synths')}>
                      {groupedPresets.synths.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                  </select>

                  <select
                    value={track.midiDeviceId}
                    onChange={(e) =>
                      updateStudioTrack(track.index, { midiDeviceId: e.target.value })
                    }
                    className="w-full rounded bg-zinc-900 px-1 py-0.5 text-[9px] text-zinc-400"
                  >
                    <option value="all">{t('studio.allMidiInputs')}</option>
                    {midiInputs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={track.insertPluginId ?? ''}
                    onChange={(e) => {
                      const val = e.target.value || null;
                      updateStudioTrack(track.index, { insertPluginId: val });
                      if (val) void loadHostPlugin(val);
                    }}
                    className="w-full rounded bg-zinc-900 px-1 py-0.5 text-[9px] text-fuchsia-300"
                  >
                    <option value="">{t('studio.noInsertPlugin')}</option>
                    {snap.scannedPlugins.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        FX: {pl.name}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1">
                    <Volume2 className="h-3 w-3 shrink-0 text-zinc-500" />
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={track.volume}
                      onChange={(e) =>
                        updateStudioTrack(track.index, { volume: Number(e.target.value) })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => updateStudioTrack(track.index, { muted: !track.muted })}
                      className={`rounded py-0.5 text-[9px] font-black ${
                        track.muted
                          ? 'bg-rose-500 text-white'
                          : 'bg-zinc-900 text-zinc-400 hover:text-white'
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStudioTrack(track.index, { solo: !track.solo })}
                      className={`rounded py-0.5 text-[9px] font-black ${
                        track.solo
                          ? 'bg-amber-400 text-zinc-950'
                          : 'bg-zinc-900 text-zinc-400 hover:text-white'
                      }`}
                    >
                      S
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {/* 9th Column: Scene Launchers */}
            <div className="flex flex-col gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/60 p-2">
              <div className="text-center text-[10px] font-black uppercase tracking-wider text-zinc-400">
                {t('studio.scenes')}
              </div>
              {[0, 1, 2, 3].map((sceneIdx) => (
                <button
                  key={sceneIdx}
                  type="button"
                  onClick={() => void launchStudioScene(sceneIdx)}
                  className="flex items-center justify-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 py-2 text-[10px] font-black text-cyan-200 hover:bg-cyan-500/25"
                >
                  <Play className="h-3 w-3" />
                  <span>{t('studio.scene')} {sceneIdx + 1}</span>
                </button>
              ))}
              <div className="mt-auto rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-center text-[9px] text-zinc-500">
                {t('studio.launchpadMirror')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Dock Tabs: Mini Piano Roll vs Microphone Sampler */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setBottomPanel('pianoroll')}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black uppercase ${
            bottomPanel === 'pianoroll'
              ? `${theme.buttonClass} border-transparent`
              : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
          }`}
        >
          <Grid3x3 className="h-3.5 w-3.5" />
          <span>{t('studio.pianoRollTab')}</span>
        </button>
        <button
          type="button"
          onClick={() => setBottomPanel('sampler')}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black uppercase ${
            bottomPanel === 'sampler'
              ? `${theme.buttonClass} border-transparent`
              : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
          }`}
        >
          <Mic className="h-3.5 w-3.5" />
          <span>{t('studio.samplerTab')}</span>
        </button>
      </div>

      {bottomPanel === 'pianoroll' ? <MiniPianoRoll /> : <MicSamplerPanel />}
    </div>
  );
}
