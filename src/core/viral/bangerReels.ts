export interface BangerReelRecorderOptions {
  canvas: HTMLCanvasElement;
  audioStream: MediaStream | null;
  maxDurationSec?: number;
  onTick?: (elapsedSec: number) => void;
  onFinished?: (blob: Blob) => void;
  onError?: (reason: string) => void;
}

/**
 * Combines a vertical 9:16 HTML5 Canvas video stream with the live master AudioEngine stream
 * into a downloadable WebM video ready for TikTok / YouTube Shorts / Instagram Reels.
 */
export class BangerReelRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private accumulatedSec = 0;
  private paused = false;

  static isSupported(): boolean {
    return typeof MediaRecorder !== 'undefined';
  }

  isPaused(): boolean {
    return this.paused;
  }

  start(options: BangerReelRecorderOptions): boolean {
    if (!BangerReelRecorder.isSupported()) {
      options.onError?.('MediaRecorder unsupported');
      return false;
    }

    try {
      const videoStream = options.canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      if (options.audioStream) {
        tracks.push(...options.audioStream.getAudioTracks());
      }
      const combined = new MediaStream(tracks);

      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));

      this.chunks = [];
      this.accumulatedSec = 0;
      this.paused = false;
      this.recorder = mimeType
        ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 4_500_000 })
        : new MediaRecorder(combined);

      this.recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) this.chunks.push(ev.data);
      };

      this.recorder.onstop = () => {
        if (this.timer) {
          clearInterval(this.timer);
          this.timer = null;
        }
        this.paused = false;
        const blob = new Blob(this.chunks, { type: 'video/webm' });
        options.onFinished?.(blob);
      };

      this.startedAt = performance.now();
      const maxSec = options.maxDurationSec ?? 15;
      this.recorder.start(250);

      this.timer = setInterval(() => {
        if (this.paused) return;
        const elapsed = this.accumulatedSec + (performance.now() - this.startedAt) / 1000;
        options.onTick?.(Math.min(maxSec, elapsed));
        if (elapsed >= maxSec) {
          this.stop();
        }
      }, 100);

      return true;
    } catch {
      options.onError?.('Failed to start reel recording');
      return false;
    }
  }

  pause(): void {
    if (!this.recorder || this.recorder.state !== 'recording' || this.paused) return;
    this.accumulatedSec += (performance.now() - this.startedAt) / 1000;
    this.paused = true;
    if (typeof this.recorder.pause === 'function') {
      this.recorder.pause();
    }
  }

  resume(): void {
    if (!this.recorder || !this.paused) return;
    this.startedAt = performance.now();
    this.paused = false;
    if (this.recorder.state === 'paused' && typeof this.recorder.resume === 'function') {
      this.recorder.resume();
    }
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.paused = false;
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
  }
}

export type BangerReelThemeId = 'cyber-neon' | 'crimson-metal' | 'pixel-arcade';

const NOTE_LABELS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

/** Draw one animated 9:16 vertical Banger Reel frame onto a 720x1280 or 1080x1920 Canvas. */
export function drawBangerReelFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  params: {
    title: string;
    subtitle: string;
    studioTitle: string;
    accentHex: string;
    themeId?: BangerReelThemeId;
    activeNotes?: readonly number[];
    waveform: number[];
    spectrum: number[];
    showWatermark: boolean;
    elapsedSec: number;
  }
): void {
  const {
    title,
    subtitle,
    studioTitle,
    accentHex,
    themeId = 'cyber-neon',
    activeNotes = [],
    waveform,
    spectrum,
    showWatermark,
    elapsedSec,
  } = params;

  ctx.save();
  ctx.scale(width / 720, height / 1280);
  const w = 720;
  const h = 1280;

  const palette =
    themeId === 'crimson-metal'
      ? { top: '#09090b', mid: '#2a0812', accent: '#f43f5e' }
      : themeId === 'pixel-arcade'
        ? { top: '#05140c', mid: '#0c2919', accent: '#4ade80' }
        : { top: '#09090b', mid: '#111827', accent: accentHex };

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, palette.top);
  bg.addColorStop(0.5, palette.mid);
  bg.addColorStop(1, palette.top);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Theme-specific animated texture (grid or CRT scanlines)
  if (themeId === 'pixel-arcade') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 2);
    }
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    const scrollOffset = (elapsedSec * 45) % 48;
    for (let y = scrollOffset; y < h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  // Header
  ctx.fillStyle = palette.accent;
  ctx.font = themeId === 'pixel-arcade' ? '900 22px monospace' : '900 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`BANGER REEL • ${themeId.toUpperCase()}`, w / 2, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px sans-serif';
  ctx.fillText(title.slice(0, 24), w / 2, 162);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(subtitle.slice(0, 34), w / 2, 206);

  // Live Oscilloscope
  const oscY = 260;
  const oscH = 240;
  ctx.fillStyle = 'rgba(9,9,11,0.78)';
  ctx.fillRect(48, oscY, w - 96, oscH);
  ctx.strokeStyle = `${palette.accent}99`;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, oscY, w - 96, oscH);

  ctx.beginPath();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.shadowColor = palette.accent;
  ctx.shadowBlur = 16;
  if (waveform.length > 1) {
    const step = (w - 120) / (waveform.length - 1);
    for (let i = 0; i < waveform.length; i += 1) {
      const x = 60 + i * step;
      const y = oscY + oscH / 2 - (waveform[i] ?? 0) * (oscH * 0.42);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  } else {
    ctx.moveTo(60, oscY + oscH / 2);
    ctx.lineTo(w - 60, oscY + oscH / 2);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Live Played Notes Pill Strip
  const notesY = 532;
  ctx.fillStyle = 'rgba(9,9,11,0.72)';
  ctx.fillRect(48, notesY, w - 96, 56);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.strokeRect(48, notesY, w - 96, 56);
  const noteText =
    activeNotes.length > 0
      ? activeNotes
          .slice(0, 6)
          .map((n) => `${NOTE_LABELS[n % 12]}${Math.floor(n / 12) - 1}`)
          .join('  •  ')
      : 'PLAY LIVE NOTES';
  ctx.fillStyle = activeNotes.length > 0 ? palette.accent : '#52525b';
  ctx.font = '900 22px monospace';
  ctx.fillText(noteText, w / 2, notesY + 36);

  // Live Spectrum Bars
  const specY = 620;
  const specH = 190;
  const barCount = Math.max(8, spectrum.length || 16);
  const barW = (w - 112) / barCount;
  for (let i = 0; i < barCount; i += 1) {
    const lvl = spectrum[i] ?? 0;
    const bh = Math.max(8, lvl * specH);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(56 + i * barW + 3, specY + specH - bh, Math.max(4, barW - 6), bh);
  }

  // Animated 8x8 Launchpad Grid
  const gridY = 852;
  const cell = 34;
  const gap = 8;
  const totalGridW = 8 * cell + 7 * gap;
  const gridX = (w - totalGridW) / 2;
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const energy = spectrum[(c * 2) % Math.max(1, spectrum.length)] ?? 0;
      const noteHit = activeNotes.some((n) => n % 8 === c);
      const lit = 7 - r < Math.round(energy * 8) || (noteHit && r >= 6);
      ctx.fillStyle = lit ? palette.accent : '#18181b';
      ctx.fillRect(gridX + c * (cell + gap), gridY + r * (cell + gap), cell, cell);
    }
  }

  if (showWatermark) {
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`Made in ${studioTitle}`, w / 2, h - 52);
  }
  ctx.restore();
}
