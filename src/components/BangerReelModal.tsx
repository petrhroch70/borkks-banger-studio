import { Circle, Download, Eye, Film, Pause, Play, RotateCcw, Square, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  BangerReelRecorder,
  drawBangerReelFrame,
  type BangerReelThemeId,
} from '../core/viral/bangerReels';
import { ACCENT_THEMES, useProfileStore } from '../store/useProfileStore';
import { useStudioStore } from '../store/useStudioStore';

interface BangerReelModalProps {
  open: boolean;
  onClose: () => void;
}

export function BangerReelModal({ open, onClose }: BangerReelModalProps) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<BangerReelRecorder | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [maxDurationSec, setMaxDurationSec] = useState<15 | 30>(15);
  const [reelUrl, setReelUrl] = useState<string | null>(null);
  const [hideWatermarkPro, setHideWatermarkPro] = useState(false);
  const [themeId, setThemeId] = useState<BangerReelThemeId>('cyber-neon');
  const [quality, setQuality] = useState<'720p' | '1080p'>('720p');

  const snap = useStudioStore((s) => s.snapshot);
  const presets = useStudioStore((s) => s.presets);
  const activeSection = useStudioStore((s) => s.activeSection);
  const isFeatureAllowed = useStudioStore((s) => s.isFeatureAllowed);
  const unlockAudio = useStudioStore((s) => s.unlockAudio);
  const canProReels = isFeatureAllowed('pro.reels_4k_no_watermark');
  const canvasWidth = canProReels && quality === '1080p' ? 1080 : 720;
  const canvasHeight = canProReels && quality === '1080p' ? 1920 : 1280;
  const getWaveformSamples = useStudioStore((s) => s.getWaveformSamples);
  const getSpectrumLevels = useStudioStore((s) => s.getSpectrumLevels);
  const getMasterAudioStream = useStudioStore((s) => s.getMasterAudioStream);

  const activeProfile = useProfileStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!
  );
  const theme = ACCENT_THEMES[activeProfile.accent];

  const activePreset = presets.find((p) => p.id === snap.activePresetId) ?? presets[0]!;
  const displayTitle =
    activeSection === 'frankensound'
      ? snap.activeFrankenPatch.name
      : activeSection === 'studio'
        ? snap.studio.project.name
        : activePreset.name;

  // Keep canvas rendering at 60 FPS whenever modal is open OR recording while minimized
  const shouldRenderCanvas = open || isRecording;

  useEffect(() => {
    if (!shouldRenderCanvas) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const started = performance.now();

    const loop = (now: number) => {
      drawBangerReelFrame(ctx, canvas.width, canvas.height, {
        title: displayTitle,
        subtitle: activeProfile.name,
        studioTitle: activeProfile.studioTitle,
        accentHex: theme.hex,
        themeId,
        activeNotes: useStudioStore.getState().snapshot.activeNotes,
        waveform: getWaveformSamples(),
        spectrum: getSpectrumLevels(16),
        showWatermark: !(canProReels && hideWatermarkPro),
        elapsedSec: (now - started) / 1000,
      });
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    shouldRenderCanvas,
    displayTitle,
    activeProfile.name,
    activeProfile.studioTitle,
    theme.hex,
    themeId,
    canProReels,
    hideWatermarkPro,
    canvasWidth,
    canvasHeight,
    getWaveformSamples,
    getSpectrumLevels,
  ]);

  useEffect(() => {
    if (!open || minimized) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRecording) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, minimized, isRecording, onClose]);

  if (!open && !isRecording) return null;

  const handleStartRec = async () => {
    if (!snap.audioUnlocked) {
      await unlockAudio();
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (reelUrl) {
      URL.revokeObjectURL(reelUrl);
      setReelUrl(null);
    }

    const rec = new BangerReelRecorder();
    recorderRef.current = rec;
    const ok = rec.start({
      canvas,
      audioStream: getMasterAudioStream(),
      maxDurationSec,
      onTick: (sec) => setElapsedSec(sec),
      onFinished: (blob) => {
        setIsRecording(false);
        setIsPaused(false);
        setMinimized(false);
        setReelUrl(URL.createObjectURL(blob));
      },
      onError: () => {
        setIsRecording(false);
        setIsPaused(false);
        setMinimized(false);
      },
    });
    if (ok) {
      setIsRecording(true);
      setIsPaused(false);
      setElapsedSec(0);
      // Automatically minimize to top floating pill so user can freely play & jam!
      setMinimized(true);
    }
  };

  const handleTogglePause = () => {
    if (!recorderRef.current || !isRecording) return;
    if (isPaused) {
      recorderRef.current.resume();
      setIsPaused(false);
    } else {
      recorderRef.current.pause();
      setIsPaused(true);
    }
  };

  const handleStopRec = () => {
    recorderRef.current?.stop();
    setIsRecording(false);
    setIsPaused(false);
    setMinimized(false);
  };

  const handleCloseAll = () => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      setIsPaused(false);
    }
    setMinimized(false);
    onClose();
  };

  // Single persistent canvas element stays mounted across setup <-> minimized recording
  // so MediaRecorder never loses its captureStream!
  const modalContent = (
    <>
      {/* Minimized Floating Recording Pill at Top Bar (App underneath stays 100% playable!) */}
      {minimized && (
        <div className="pointer-events-none fixed inset-x-0 top-[56px] z-[110] flex justify-center px-3 pt-2">
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-rose-500/60 bg-zinc-950/95 px-4 py-1.5 shadow-[0_0_28px_rgba(244,63,94,0.45)] backdrop-blur-md">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isPaused ? 'bg-amber-400' : 'animate-pulse bg-rose-500'
              }`}
            />
            <span className="font-mono text-xs font-black text-white">
              {isPaused ? t('reels.pausedBadge') : 'REC'} {elapsedSec.toFixed(1)}s / {maxDurationSec}s
            </span>
            <div className="h-4 w-px bg-zinc-800" />
            <button
              type="button"
              onClick={handleTogglePause}
              className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-bold text-zinc-200 hover:bg-zinc-800"
            >
              {isPaused ? <Play className="h-3 w-3 text-emerald-400" /> : <Pause className="h-3 w-3 text-amber-300" />}
              <span>{isPaused ? t('reels.resume') : t('reels.pause')}</span>
            </button>
            <button
              type="button"
              onClick={handleStopRec}
              className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-black uppercase text-white hover:bg-rose-400"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>{t('reels.stopRec')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMinimized(false)}
              title={t('reels.showPreview')}
              className="rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Full Modal Backdrop (hidden cleanly via CSS when minimized so canvas stays alive!) */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget && !isRecording) handleCloseAll();
        }}
        className={`fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm ${
          minimized ? 'pointer-events-none invisible opacity-0' : 'visible opacity-100'
        }`}
      >
        <div className="my-auto flex max-h-[92vh] w-full max-w-2xl flex-col gap-4 overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-900 p-4 shadow-2xl sm:flex-row">
          {/* Vertical 9:16 Live Preview Canvas OR Recorded Video Player */}
          <div className="mx-auto flex shrink-0 flex-col items-center justify-center gap-2">
            <canvas
              ref={canvasRef}
              width={canvasWidth}
              height={canvasHeight}
              className={`aspect-[9/16] max-h-[60vh] w-[225px] max-w-full rounded-xl border border-zinc-700 bg-zinc-950 object-contain shadow-lg ${
                reelUrl && !isRecording ? 'hidden' : 'block'
              }`}
            />
            {reelUrl && !isRecording && (
              <video
                src={reelUrl}
                controls
                playsInline
                className="aspect-[9/16] max-h-[60vh] w-[225px] max-w-full rounded-xl border border-emerald-500/50 bg-black shadow-lg"
              />
            )}
          </div>

          {/* Right Controls */}
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-black text-white">
                  <Film className={`h-4 w-4 ${theme.textClass}`} />
                  <span>{t('reels.title')}</span>
                </h2>
                <button
                  type="button"
                  onClick={handleCloseAll}
                  className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-zinc-300">{t('reels.desc')}</p>
              <p className="mt-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] text-cyan-200">
                {t('reels.minimizeHint')}
              </p>

              <div className="mt-3 space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs">
                <div className="font-bold text-zinc-200">{displayTitle}</div>
                <div className="text-[11px] text-zinc-400">
                  {canvasWidth}×{canvasHeight} (9:16) • WebM • {maxDurationSec}s
                </div>

                {/* Duration selector */}
                <div className="flex items-center gap-1.5">
                  {([15, 30] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={isRecording}
                      onClick={() => setMaxDurationSec(sec)}
                      className={`rounded-lg border px-2 py-1 text-[10px] font-bold disabled:opacity-50 ${
                        maxDurationSec === sec
                          ? theme.badgeClass
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>

                {/* 3 Visual Themes */}
                <div className="flex flex-wrap gap-1.5">
                  {(['cyber-neon', 'crimson-metal', 'pixel-arcade'] as BangerReelThemeId[]).map(
                    (tid) => (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => setThemeId(tid)}
                        className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                          themeId === tid
                            ? theme.badgeClass
                            : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                        }`}
                      >
                        {t(`reels.themes.${tid}`)}
                      </button>
                    )
                  )}
                </div>

                {/* 720p Free vs 1080p PRO */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => setQuality('720p')}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                      quality === '720p'
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-zinc-800 text-zinc-400'
                    }`}
                  >
                    720p (FREE)
                  </button>
                  <button
                    type="button"
                    disabled={!canProReels || isRecording}
                    onClick={() => setQuality('1080p')}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-bold disabled:opacity-35 ${
                      quality === '1080p' && canProReels
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-zinc-800 text-zinc-400'
                    }`}
                  >
                    1080p Full HD (PRO)
                  </button>
                </div>

                {canProReels && (
                  <label className="flex items-center gap-2 text-[11px] text-amber-300">
                    <input
                      type="checkbox"
                      checked={hideWatermarkPro}
                      onChange={(e) => setHideWatermarkPro(e.target.checked)}
                      className="accent-amber-400"
                    />
                    <span>{t('reels.proNoWatermark')}</span>
                  </label>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {isRecording ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMinimized(true)}
                    className="flex-1 rounded-xl border border-zinc-700 bg-zinc-800 py-2 text-xs font-bold text-zinc-100 hover:bg-zinc-700"
                  >
                    {t('reels.minimizeToBar')}
                  </button>
                  <button
                    type="button"
                    onClick={handleStopRec}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-500 py-2 text-xs font-black uppercase text-white hover:bg-rose-400"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>{t('reels.stopRec')}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleStartRec()}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-black uppercase tracking-wider ${theme.buttonClass}`}
                >
                  {reelUrl ? (
                    <>
                      <RotateCcw className="h-4 w-4" />
                      <span>{t('reels.recordAgain')}</span>
                    </>
                  ) : (
                    <>
                      <Circle className="h-4 w-4 fill-current" />
                      <span>{t('reels.startRec')}</span>
                    </>
                  )}
                </button>
              )}

              {reelUrl && !isRecording && (
                <a
                  href={reelUrl}
                  download={`bbs-banger-reel-${Date.now()}.webm`}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/20 py-2 text-xs font-black uppercase text-emerald-200 hover:bg-emerald-500/30"
                >
                  <Download className="h-4 w-4" />
                  <span>{t('reels.downloadWebm')}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
