import { Circle, Download, Film, Square, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BangerReelRecorder, drawBangerReelFrame } from '../core/viral/bangerReels';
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
  const [elapsedSec, setElapsedSec] = useState(0);
  const [reelUrl, setReelUrl] = useState<string | null>(null);
  const [hideWatermarkPro, setHideWatermarkPro] = useState(false);

  const snap = useStudioStore((s) => s.snapshot);
  const presets = useStudioStore((s) => s.presets);
  const activeSection = useStudioStore((s) => s.activeSection);
  const devUnlockAll = useStudioStore((s) => s.devUnlockAll);
  const unlockAudio = useStudioStore((s) => s.unlockAudio);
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

  // Live 9:16 preview animation loop
  useEffect(() => {
    if (!open) return;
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
        waveform: getWaveformSamples(),
        spectrum: getSpectrumLevels(16),
        showWatermark: !(devUnlockAll && hideWatermarkPro),
        elapsedSec: (now - started) / 1000,
      });
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      recorderRef.current?.stop();
    };
  }, [
    open,
    displayTitle,
    activeProfile.name,
    activeProfile.studioTitle,
    theme.hex,
    devUnlockAll,
    hideWatermarkPro,
    getWaveformSamples,
    getSpectrumLevels,
  ]);

  if (!open) return null;

  const handleToggleRec = async () => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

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
      maxDurationSec: 15,
      onTick: (sec) => setElapsedSec(sec),
      onFinished: (blob) => {
        setIsRecording(false);
        setReelUrl(URL.createObjectURL(blob));
      },
      onError: () => setIsRecording(false),
    });
    if (ok) {
      setIsRecording(true);
      setElapsedSec(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex w-full max-w-2xl flex-col gap-4 rounded-2xl border border-zinc-700 bg-zinc-900 p-4 shadow-2xl sm:flex-row">
        {/* Vertical 9:16 Live Preview Canvas */}
        <div className="mx-auto w-[225px] shrink-0">
          <canvas
            ref={canvasRef}
            width={720}
            height={1280}
            className="aspect-[9/16] w-full rounded-xl border border-zinc-700 bg-zinc-950 shadow-lg"
          />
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
                onClick={onClose}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-zinc-400">{t('reels.desc')}</p>

            <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs">
              <div className="font-bold text-zinc-200">{displayTitle}</div>
              <div className="mt-1 text-[11px] text-zinc-400">
                720×1280 (9:16) • WebM • {t('reels.maxDuration')}
              </div>
              {devUnlockAll && (
                <label className="mt-2 flex items-center gap-2 text-[11px] text-amber-300">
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
            {isRecording && (
              <div className="text-center font-mono text-xs font-bold text-rose-400">
                ● REC {elapsedSec.toFixed(1)}s / 15.0s
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleToggleRec()}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-black uppercase tracking-wider ${
                isRecording ? 'bg-rose-500 text-white' : theme.buttonClass
              }`}
            >
              {isRecording ? <Square className="h-4 w-4" /> : <Circle className="h-4 w-4 fill-current" />}
              <span>{isRecording ? t('reels.stopRec') : t('reels.startRec')}</span>
            </button>

            {reelUrl && (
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
  );
}
