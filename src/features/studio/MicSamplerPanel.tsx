import {
  FlaskConical,
  Keyboard,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ACCENT_THEMES, useProfileStore } from '../../store/useProfileStore';
import { useStudioStore } from '../../store/useStudioStore';

export function MicSamplerPanel() {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const mic = useStudioStore((s) => s.snapshot.micSampler);
  const micChromaticActive = useStudioStore((s) => s.snapshot.micChromaticActive);
  const startMicRecording = useStudioStore((s) => s.startMicRecording);
  const stopMicRecording = useStudioStore((s) => s.stopMicRecording);
  const loadMicSampleFile = useStudioStore((s) => s.loadMicSampleFile);
  const setMicTrim = useStudioStore((s) => s.setMicTrim);
  const normalizeMicSample = useStudioStore((s) => s.normalizeMicSample);
  const reverseMicSample = useStudioStore((s) => s.reverseMicSample);
  const setMicPitch = useStudioStore((s) => s.setMicPitch);
  const setMicFx = useStudioStore((s) => s.setMicFx);
  const previewMicSample = useStudioStore((s) => s.previewMicSample);
  const enableMicChromaticMode = useStudioStore((s) => s.enableMicChromaticMode);
  const sendMicSampleToFrankenStitch = useStudioStore((s) => s.sendMicSampleToFrankenStitch);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);

  const activeProfile = useProfileStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!
  );
  const theme = ACCENT_THEMES[activeProfile.accent];

  // Draw sample waveform & trim handles on Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, w, h);

    if (mic.peaks.length === 0) {
      ctx.strokeStyle = '#27272a';
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      return;
    }

    const barW = w / mic.peaks.length;
    for (let i = 0; i < mic.peaks.length; i += 1) {
      const peak = mic.peaks[i] ?? 0;
      const pos = i / mic.peaks.length;
      const inTrim = pos >= mic.trimStart && pos <= mic.trimEnd;
      const barH = Math.max(3, peak * (h * 0.85));
      ctx.fillStyle = inTrim ? theme.hex : '#3f3f46';
      ctx.fillRect(i * barW + 1, (h - barH) / 2, Math.max(2, barW - 2), barH);
    }

    // Trim markers
    const sx = mic.trimStart * w;
    const ex = mic.trimEnd * w;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, sx, h);
    ctx.fillRect(ex, 0, w - ex, h);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, h);
    ctx.moveTo(ex, 0);
    ctx.lineTo(ex, h);
    ctx.stroke();
  }, [mic.peaks, mic.trimStart, mic.trimEnd, theme.hex]);

  const handleFileUpload = async (file: File) => {
    const buf = await file.arrayBuffer();
    await loadMicSampleFile(file.name, buf);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Mic className={`h-4 w-4 ${theme.textClass}`} />
          <h3 className="text-xs font-black uppercase tracking-wider text-zinc-100">
            {t('studio.sampler.title')}
          </h3>
          {mic.hasSample && (
            <span className="rounded bg-zinc-950 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
              {mic.sampleName} ({mic.durationSec.toFixed(2)}s)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (mic.isRecording ? stopMicRecording() : void startMicRecording())}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black uppercase ${
              mic.isRecording
                ? 'animate-pulse bg-rose-500 text-white'
                : 'border border-rose-500/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
            }`}
          >
            {mic.isRecording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            <span>{mic.isRecording ? t('studio.sampler.stopRec') : t('studio.sampler.recordMic')}</span>
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-cyan-400">
            <Upload className="h-3.5 w-3.5 text-cyan-400" />
            <span>{t('studio.sampler.importAudio')}</span>
            <input
              type="file"
              accept="audio/*,.wav,.mp3,.ogg"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
              }}
            />
          </label>
        </div>
      </div>

      {mic.errorKey && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-300">
          {t(mic.errorKey)}
        </div>
      )}

      <canvas
        ref={canvasRef}
        width={900}
        height={100}
        className="h-[100px] w-full rounded-xl border border-zinc-800 bg-zinc-950"
      />

      {/* Trim, Edit & FX Controls */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-zinc-400">
            <span>{t('studio.sampler.trimStart')}</span>
            <input
              type="range"
              min={0}
              max={0.9}
              step={0.01}
              value={mic.trimStart}
              disabled={!mic.hasSample}
              onChange={(e) => setMicTrim(Number(e.target.value), mic.trimEnd)}
              className="w-24 accent-amber-400"
            />
          </label>
          <label className="flex items-center gap-1.5 text-zinc-400">
            <span>{t('studio.sampler.trimEnd')}</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.01}
              value={mic.trimEnd}
              disabled={!mic.hasSample}
              onChange={(e) => setMicTrim(mic.trimStart, Number(e.target.value))}
              className="w-24 accent-amber-400"
            />
          </label>
          <button
            type="button"
            disabled={!mic.hasSample}
            onClick={normalizeMicSample}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-bold text-zinc-200 hover:bg-zinc-800 disabled:opacity-40"
          >
            <Sparkles className="h-3 w-3 text-cyan-400" />
            {t('studio.sampler.normalize')}
          </button>
          <button
            type="button"
            disabled={!mic.hasSample}
            onClick={reverseMicSample}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold disabled:opacity-40 ${
              mic.reversed
                ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                : 'border-zinc-700 bg-zinc-950 text-zinc-200'
            }`}
          >
            <RotateCcw className="h-3 w-3" />
            {t('studio.sampler.reverse')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-zinc-400">
            <span>{t('studio.sampler.pitch')}: {mic.pitchSemitones > 0 ? `+${mic.pitchSemitones}` : mic.pitchSemitones}</span>
            <input
              type="range"
              min={-12}
              max={12}
              step={1}
              value={mic.pitchSemitones}
              disabled={!mic.hasSample}
              onChange={(e) => setMicPitch(Number(e.target.value))}
              className="w-20 accent-cyan-400"
            />
          </label>
          <label className="flex items-center gap-1.5 text-zinc-400">
            <span>{t('franken.knobs.drive')}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={mic.drive}
              disabled={!mic.hasSample}
              onChange={(e) => setMicFx(Number(e.target.value), mic.reverb)}
              className="w-16 accent-orange-400"
            />
          </label>
          <label className="flex items-center gap-1.5 text-zinc-400">
            <span>{t('franken.knobs.reverb')}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={mic.reverb}
              disabled={!mic.hasSample}
              onChange={(e) => setMicFx(mic.drive, Number(e.target.value))}
              className="w-16 accent-sky-400"
            />
          </label>
        </div>
      </div>

      {/* 3 One-Click Creative Actions */}
      <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-3">
        <button
          type="button"
          disabled={!mic.hasSample}
          onClick={() => void previewMicSample()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-bold text-zinc-100 hover:bg-zinc-800 disabled:opacity-40"
        >
          <Play className="h-3.5 w-3.5 text-emerald-400" />
          <span>{t('studio.sampler.triggerPad')}</span>
        </button>

        <button
          type="button"
          disabled={!mic.hasSample}
          onClick={() => enableMicChromaticMode(!micChromaticActive)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold disabled:opacity-40 ${
            micChromaticActive
              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
              : 'border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-800'
          }`}
        >
          <Keyboard className="h-3.5 w-3.5" />
          <span>{t('studio.sampler.toChromatic')}</span>
        </button>

        <button
          type="button"
          disabled={!mic.hasSample}
          onClick={() => {
            if (sendMicSampleToFrankenStitch()) {
              setActiveSection('frankensound');
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-500/50 bg-fuchsia-500/20 px-3 py-2 text-xs font-bold text-fuchsia-200 hover:bg-fuchsia-500/30 disabled:opacity-40"
        >
          <FlaskConical className="h-3.5 w-3.5" />
          <span>{t('studio.sampler.sendToStitch')}</span>
        </button>
      </div>
    </div>
  );
}
