import { AlertTriangle, Check, Gauge, Play, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ACCENT_THEMES, useProfileStore } from '../store/useProfileStore';
import { useStudioStore } from '../store/useStudioStore';

interface LatencyCalibrationModalProps {
  open: boolean;
  onClose: () => void;
}

const TOTAL_BEATS = 8;
const BEAT_INTERVAL_MS = 600;

export function LatencyCalibrationModal({ open, onClose }: LatencyCalibrationModalProps) {
  const { t } = useTranslation();
  const [running, setRunning] = useState(false);
  const [beatIndex, setBeatIndex] = useState(0);
  const [flash, setFlash] = useState(false);
  const [offsets, setOffsets] = useState<number[]>([]);
  const [measuredMs, setMeasuredMs] = useState<number | null>(null);

  const lastBeatTimeRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const playCalibrationPulse = useStudioStore((s) => s.playCalibrationPulse);
  const activeProfile = useProfileStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!
  );
  const updateLatencyOffsetMs = useProfileStore((s) => s.updateLatencyOffsetMs);
  const theme = ACCENT_THEMES[activeProfile.accent];

  const stopTest = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRunning(false);
  }, []);

  const recordTap = useCallback(() => {
    if (!running || lastBeatTimeRef.current === 0) return;
    const now = performance.now();
    let delta = now - lastBeatTimeRef.current;
    if (delta > BEAT_INTERVAL_MS / 2) {
      delta -= BEAT_INTERVAL_MS;
    }
    const clamped = Math.max(-150, Math.min(250, Math.round(delta)));
    setOffsets((prev) => {
      const next = [...prev, clamped];
      const sorted = [...next].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
      setMeasuredMs(median);
      return next;
    });
  }, [running]);

  useEffect(() => {
    if (!open || !running) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        recordTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, running, recordTap]);

  useEffect(() => {
    if (!open) {
      stopTest();
    }
    return stopTest;
  }, [open, stopTest]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleStart = async () => {
    stopTest();
    setOffsets([]);
    setMeasuredMs(null);
    setBeatIndex(1);
    setRunning(true);

    let count = 1;
    lastBeatTimeRef.current = performance.now();
    setFlash(true);
    void playCalibrationPulse();
    window.setTimeout(() => setFlash(false), 120);

    timerRef.current = setInterval(() => {
      count += 1;
      if (count > TOTAL_BEATS) {
        stopTest();
        return;
      }
      setBeatIndex(count);
      lastBeatTimeRef.current = performance.now();
      setFlash(true);
      void playCalibrationPulse();
      window.setTimeout(() => setFlash(false), 120);
    }, BEAT_INTERVAL_MS);
  };

  const handleSave = async () => {
    if (measuredMs !== null) {
      await updateLatencyOffsetMs(measuredMs);
    }
    onClose();
  };

  const savedOffset = activeProfile.latencyOffsetMs ?? 0;

  const modalContent = (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="my-auto max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-black text-white">
            <Gauge className={`h-4 w-4 ${theme.textClass}`} />
            <span>{t('calibration.title')}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-400">{t('calibration.desc')}</p>

        {/* Visual Pulse Indicator */}
        <div className="flex flex-col items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-5">
          <div
            className={`flex h-20 w-20 items-center justify-center rounded-full border-2 font-mono text-xl font-black transition-all duration-75 ${
              flash ? 'scale-110 text-zinc-950' : 'border-zinc-700 text-zinc-400'
            }`}
            style={
              flash
                ? { backgroundColor: theme.hex, borderColor: theme.hex, boxShadow: `0 0 28px ${theme.hex}` }
                : undefined
            }
          >
            {running ? `${beatIndex}/${TOTAL_BEATS}` : `${measuredMs ?? savedOffset}ms`}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleStart()}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black uppercase ${theme.buttonClass}`}
            >
              <Play className="h-3.5 w-3.5" />
              <span>{t('calibration.start')}</span>
            </button>
            <button
              type="button"
              disabled={!running}
              onClick={recordTap}
              className="rounded-xl border border-amber-400/60 bg-amber-400/20 px-5 py-2 text-xs font-black uppercase text-amber-200 hover:bg-amber-400/30 disabled:opacity-35"
            >
              {t('calibration.tapBtn')} ({offsets.length})
            </button>
          </div>
        </div>

        {/* Result & Bluetooth Warning */}
        {measuredMs !== null && (
          <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs">
            <div className="flex justify-between font-bold text-zinc-200">
              <span>{t('calibration.measured')}:</span>
              <span className="font-mono text-cyan-300">{measuredMs} ms</span>
            </div>
            {Math.abs(measuredMs) > 60 && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>{t('calibration.btWarning')}</span>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-zinc-800 pt-3 text-xs">
          <span className="text-zinc-500">
            {t('calibration.savedOffset')}: <strong className="text-zinc-200">{savedOffset} ms</strong>
          </span>
          <button
            type="button"
            disabled={measuredMs === null}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-zinc-950 hover:bg-emerald-400 disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{t('calibration.save')}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
