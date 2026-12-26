import type { LearnSessionResult } from '../learn/learnEvaluator';

/**
 * Generates and downloads a collectible PNG "Brag Card" for Learn Arcade results
 * (stars, accuracy %, score, max combo, rank and studio watermark).
 */
export function downloadLearnScoreCardPng(
  result: LearnSessionResult,
  playerName: string,
  rankName: string,
  studioTitle: string,
  accentHex: string
): void {
  const w = 840;
  const h = 480;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const stars =
    result.accuracyPercent >= 90 ? 3 : result.accuracyPercent >= 75 ? 2 : result.accuracyPercent >= 50 ? 1 : 0;

  // Dark neon stage background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#09090b');
  bg.addColorStop(0.55, '#131524');
  bg.addColorStop(1, '#09090b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Outer glowing frame
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 18;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.shadowBlur = 0;

  // Header badge
  ctx.fillStyle = accentHex;
  ctx.font = '900 18px sans-serif';
  ctx.fillText('ARCADE SCORE CARD', 48, 66);

  if (result.isNewRecord) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(w - 230, 40, 180, 34);
    ctx.fillStyle = '#09090b';
    ctx.font = '900 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ NEW RECORD! ★', w - 140, 63);
    ctx.textAlign = 'left';
  }

  // Song Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px sans-serif';
  ctx.fillText(result.songTitle.slice(0, 30), 48, 126);

  // Player & Rank
  ctx.fillStyle = '#a1a1aa';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`${playerName}  •  ${rankName}`, 48, 162);

  // 3 Big Golden Stars
  ctx.font = '900 68px sans-serif';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < stars ? '#facc15' : '#27272a';
    if (i < stars) {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 16;
    }
    ctx.fillText('★', 48 + i * 74, 246);
    ctx.shadowBlur = 0;
  }

  // Big Accuracy Percentage
  ctx.fillStyle = accentHex;
  ctx.font = '900 72px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${result.accuracyPercent}%`, w - 52, 244);
  ctx.textAlign = 'left';

  // Stats Row
  const stats = [
    { label: 'SCORE', value: result.score.toLocaleString(), color: '#ffffff' },
    { label: 'MAX COMBO', value: `x${result.maxCombo}`, color: '#facc15' },
    { label: 'PERFECT', value: String(result.perfectCount), color: '#22d3ee' },
    { label: 'GREAT / GOOD', value: `${result.greatCount} / ${result.goodCount}`, color: '#4ade80' },
  ];

  const cardW = (w - 96 - 36) / 4;
  stats.forEach((st, i) => {
    const sx = 48 + i * (cardW + 12);
    ctx.fillStyle = 'rgba(24,24,27,0.9)';
    ctx.fillRect(sx, 286, cardW, 92);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx, 286, cardW, 92);
    ctx.fillStyle = '#a1a1aa';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(st.label, sx + 14, 314);
    ctx.fillStyle = st.color;
    ctx.font = '900 28px monospace';
    ctx.fillText(st.value, sx + 14, 356);
  });

  // Footer Watermark
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`Played in ${studioTitle}`, 48, h - 42);
  ctx.fillStyle = '#71717a';
  ctx.font = '14px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(new Date(result.completedAt).toLocaleDateString(), w - 48, h - 42);

  const link = document.createElement('a');
  const slug = result.songTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'score';
  link.download = `bbs-score-${slug}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
