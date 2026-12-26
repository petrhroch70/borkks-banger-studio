import { useEffect, useState } from 'react';
import { useStudioStore } from '../store/useStudioStore';

interface SpectrumVisualizerProps {
  color: string;
  barCount?: number;
}

/**
 * Live Header Mini Spectrum Analyzer + Peak VU & Limiter (-1 dB) LED indicator.
 */
export function SpectrumVisualizer({ color, barCount = 12 }: SpectrumVisualizerProps) {
  const audioUnlocked = useStudioStore((s) => s.snapshot.audioUnlocked);
  const getSpectrumLevels = useStudioStore((s) => s.getSpectrumLevels);
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: barCount }, () => 0));

  useEffect(() => {
    if (!audioUnlocked) {
      setLevels(Array.from({ length: barCount }, () => 0));
      return;
    }

    let rafId = 0;
    let lastUpdate = 0;

    const tick = (now: number) => {
      if (now - lastUpdate > 44) {
        lastUpdate = now;
        setLevels(getSpectrumLevels(barCount));
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [audioUnlocked, barCount, getSpectrumLevels]);

  const peak = Math.max(0, ...levels);
  const limiterEngaged = peak > 0.86;

  return (
    <div
      className="hidden h-7 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950/90 px-2 py-1 shadow-inner md:flex"
      aria-hidden="true"
    >
      <div className="flex h-full items-end gap-[2px]">
        {levels.map((level, idx) => {
          const heightPct = Math.max(12, Math.round(level * 100));
          const barColor = level > 0.85 ? '#f43f5e' : level > 0.65 ? '#facc15' : color;
          return (
            <div
              key={idx}
              className="w-[3px] rounded-sm transition-[height] duration-75"
              style={{
                height: `${heightPct}%`,
                backgroundColor: level > 0.06 ? barColor : '#3f3f46',
                opacity: level > 0.06 ? 0.95 : 0.4,
              }}
            />
          );
        })}
      </div>

      {/* Limiter LED */}
      <div className="flex items-center gap-1 border-l border-zinc-800 pl-1.5">
        <span
          className={`h-2 w-2 rounded-full transition ${
            limiterEngaged
              ? 'bg-rose-500 shadow-[0_0_8px_#f43f5e]'
              : audioUnlocked
                ? 'bg-emerald-500/80'
                : 'bg-zinc-700'
          }`}
        />
        <span className="font-mono text-[8px] font-black tracking-wider text-zinc-500">LIM</span>
      </div>
    </div>
  );
}
