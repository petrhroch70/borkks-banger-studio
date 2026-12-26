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

  static isSupported(): boolean {
    return typeof MediaRecorder !== 'undefined';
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
        const blob = new Blob(this.chunks, { type: 'video/webm' });
        options.onFinished?.(blob);
      };

      this.startedAt = performance.now();
      const maxSec = options.maxDurationSec ?? 15;
      this.recorder.start(250);

      this.timer = setInterval(() => {
        const elapsed = (performance.now() - this.startedAt) / 1000;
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

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
  }
}

/** Draw one animated 9:16 vertical Banger Reel frame onto a 720x1280 Canvas. */
export function drawBangerReelFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  params: {
    title: string;
    subtitle: string;
    studioTitle: string;
    accentHex: string;
    waveform: number[];
    spectrum: number[];
    showWatermark: boolean;
    elapsedSec: number;
  }
): void {
  const { title, subtitle, studioTitle, accentHex, waveform, spectrum, showWatermark, elapsedSec } =
    params;

  // Deep cyber gradient background
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#09090b');
  bg.addColorStop(0.5, '#111827');
  bg.addColorStop(1, '#09090b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle animated grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  const scrollOffset = (elapsedSec * 40) % 48;
  for (let y = scrollOffset; y < height; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Top Header Title
  ctx.fillStyle = accentHex;
  ctx.font = '900 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BANGER REEL • 9:16', width / 2, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px sans-serif';
  ctx.fillText(title.slice(0, 24), width / 2, 162);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(subtitle.slice(0, 34), width / 2, 206);

  // Live Oscilloscope panel
  const oscY = 270;
  const oscH = 260;
  ctx.fillStyle = 'rgba(9,9,11,0.75)';
  ctx.fillRect(48, oscY, width - 96, oscH);
  ctx.strokeStyle = `${accentHex}88`;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, oscY, width - 96, oscH);

  ctx.beginPath();
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 16;
  if (waveform.length > 1) {
    const step = (width - 120) / (waveform.length - 1);
    for (let i = 0; i < waveform.length; i += 1) {
      const x = 60 + i * step;
      const y = oscY + oscH / 2 - (waveform[i] ?? 0) * (oscH * 0.42);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  } else {
    ctx.moveTo(60, oscY + oscH / 2);
    ctx.lineTo(width - 60, oscY + oscH / 2);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Live Spectrum Analyzer Bars
  const specY = 580;
  const specH = 210;
  const barCount = Math.max(8, spectrum.length || 16);
  const barW = (width - 112) / barCount;
  for (let i = 0; i < barCount; i += 1) {
    const lvl = spectrum[i] ?? 0;
    const bh = Math.max(8, lvl * specH);
    ctx.fillStyle = accentHex;
    ctx.fillRect(56 + i * barW + 3, specY + specH - bh, Math.max(4, barW - 6), bh);
  }

  // Animated 8x8 Launchpad Mini Visual Grid
  const gridY = 840;
  const cell = 34;
  const gap = 8;
  const totalGridW = 8 * cell + 7 * gap;
  const gridX = (width - totalGridW) / 2;
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const energy = spectrum[(c * 2) % Math.max(1, spectrum.length)] ?? 0;
      const lit = 7 - r < Math.round(energy * 8);
      ctx.fillStyle = lit ? accentHex : '#18181b';
      ctx.fillRect(gridX + c * (cell + gap), gridY + r * (cell + gap), cell, cell);
    }
  }

  // Watermark (Free tier) or clean footer
  if (showWatermark) {
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`Made in ${studioTitle}`, width / 2, height - 56);
  }
  ctx.textAlign = 'left';
}
