import { useEffect, useState } from 'react';
import { useStudioStore } from '../store/useStudioStore';

interface SpectrumVisualizerProps {
  color: string;
  barCount?: number;
}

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
      if (now - lastUpdate > 48) {
        lastUpdate = now;
        setLevels(getSpectrumLevels(barCount));
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [audioUnlocked, barCount, getSpectrumLevels]);

  return (
    <div
      className="hidden h-7 items-end gap-[2px] rounded-lg border border-zinc-800 bg-zinc-950/90 px-1.5 py-1 md:flex"
      aria-hidden="true"
    >
      {levels.map((level, idx) => {
        const heightPct = Math.max(12, Math.round(level * 100));
        return (
          <div
            key={idx}
            className="w-[3px] rounded-sm transition-[height] duration-75"
            style={{
              height: `${heightPct}%`,
              backgroundColor: level > 0.08 ? color : '#3f3f46',
              opacity: level > 0.08 ? 0.95 : 0.45,
            }}
          />
        );
      })}
    </div>
  );
}
