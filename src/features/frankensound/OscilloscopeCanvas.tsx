import { useEffect, useRef } from 'react';
import { useStudioStore } from '../../store/useStudioStore';

interface OscilloscopeCanvasProps {
  accentColor: string;
  height?: number;
}

/**
 * 60 FPS Canvas combining live time-domain Oscilloscope + FFT Spectrum Analyzer
 * sourced from AudioEngine's master AnalyserNodes via Zustand runtime bridge.
 */
export function OscilloscopeCanvas({ accentColor, height = 112 }: OscilloscopeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioUnlocked = useStudioStore((s) => s.snapshot.audioUnlocked);
  const getWaveformSamples = useStudioStore((s) => s.getWaveformSamples);
  const getSpectrumLevels = useStudioStore((s) => s.getSpectrumLevels);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;

      // Dark lab background with subtle grid
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      // Background FFT spectrum bars
      const spectrum = getSpectrumLevels(28);
      const barW = w / spectrum.length;
      for (let i = 0; i < spectrum.length; i += 1) {
        const level = spectrum[i] ?? 0;
        const barH = Math.max(2, level * (h * 0.85));
        ctx.fillStyle = `${accentColor}30`;
        ctx.fillRect(i * barW + 2, h - barH, Math.max(2, barW - 4), barH);
      }

      // Foreground neon oscilloscope trace
      const samples = getWaveformSamples();
      ctx.beginPath();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.2;
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 10;

      if (samples.length > 0 && audioUnlocked) {
        const step = w / (samples.length - 1);
        for (let i = 0; i < samples.length; i += 1) {
          const v = samples[i] ?? 0;
          const x = i * step;
          const y = h / 2 - v * (h * 0.42);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      } else {
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [accentColor, audioUnlocked, getSpectrumLevels, getWaveformSamples]);

  return (
    <canvas
      ref={canvasRef}
      width={560}
      height={height}
      className="h-full w-full rounded-xl border border-zinc-800 bg-zinc-950"
    />
  );
}
