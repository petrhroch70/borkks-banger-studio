import {
  createBaseFrankenParams,
  type FrankenChassisId,
  type FrankenPatch,
} from '../frankensound/types';

const VALID_CHASSIS = new Set<FrankenChassisId>([
  'mug-61',
  'poly-84',
  'iron-fx',
  'chip-8',
  'stitch',
]);

function toUrlSafeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromUrlSafeBase64(encoded: string): string {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/** Encode a FrankenPatch safely to a URL-safe Base64 string (`?patch=...`). */
export function encodePatchToUrlParam(patch: FrankenPatch): string {
  const compact = {
    v: 1,
    n: patch.name,
    a: patch.author,
    c: patch.chassis,
    g: patch.genre,
    p: patch.params,
  };
  return toUrlSafeBase64(JSON.stringify(compact));
}

/** Safely decode a `?patch=...` Base64 string back into a validated FrankenPatch. */
export function decodePatchFromUrlParam(encoded: string): FrankenPatch | null {
  if (!encoded || encoded.length > 8192) return null;
  try {
    const raw = JSON.parse(fromUrlSafeBase64(encoded)) as Record<string, unknown>;
    if (!raw || raw.v !== 1 || typeof raw.c !== 'string') return null;
    if (!VALID_CHASSIS.has(raw.c as FrankenChassisId)) return null;

    const defaults = createBaseFrankenParams();
    const rawParams = (raw.p ?? {}) as Record<string, Record<string, unknown>>;

    return {
      version: 1,
      id: `shared-${Date.now().toString(36)}`,
      name: typeof raw.n === 'string' && raw.n.trim() ? raw.n.slice(0, 48) : 'Shared Banger',
      author: typeof raw.a === 'string' && raw.a.trim() ? raw.a.slice(0, 32) : 'Guest',
      chassis: raw.c as FrankenChassisId,
      genre: typeof raw.g === 'string' ? (raw.g as FrankenPatch['genre']) : 'Game OST',
      isFactory: false,
      createdAt: Date.now(),
      params: {
        common: { ...defaults.common, ...(rawParams.common ?? {}) },
        mug61: { ...defaults.mug61, ...(rawParams.mug61 ?? {}) },
        poly84: { ...defaults.poly84, ...(rawParams.poly84 ?? {}) },
        ironFx: { ...defaults.ironFx, ...(rawParams.ironFx ?? {}) },
        chip8: { ...defaults.chip8, ...(rawParams.chip8 ?? {}) },
        stitch: { ...defaults.stitch, ...(rawParams.stitch ?? {}) },
      },
    };
  } catch {
    return null;
  }
}

export function buildPatchShareUrl(patch: FrankenPatch): string {
  const param = encodePatchToUrlParam(patch);
  if (typeof window === 'undefined') return `?patch=${param}`;
  const url = new URL(window.location.href);
  url.searchParams.set('patch', param);
  return url.toString();
}

export function readPatchFromCurrentUrl(): FrankenPatch | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const encoded = params.get('patch');
  if (!encoded) return null;
  return decodePatchFromUrlParam(encoded);
}

const CHASSIS_CARD_PALETTE: Readonly<Record<FrankenChassisId, { accent: string; bg2: string }>> = {
  'mug-61': { accent: '#f59e0b', bg2: '#29170a' },
  'poly-84': { accent: '#e879f9', bg2: '#220b33' },
  'iron-fx': { accent: '#f97316', bg2: '#27130a' },
  'chip-8': { accent: '#4ade80', bg2: '#072415' },
  stitch: { accent: '#22d3ee', bg2: '#082530' },
};

/**
 * Render a collectible Patch Card PNG (840x520) on an HTML5 Canvas.
 */
export function renderPatchCardPng(
  patch: FrankenPatch,
  studioTitle: string,
  shareUrl: string
): string {
  const width = 840;
  const height = 520;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const palette = CHASSIS_CARD_PALETTE[patch.chassis];

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#09090b');
  grad.addColorStop(0.55, palette.bg2);
  grad.addColorStop(1, '#09090b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Outer glowing border
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, width - 28, height - 28);

  // Subtle grid background
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 40; x < width - 20; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 18);
    ctx.lineTo(x, height - 18);
    ctx.stroke();
  }

  // Chassis pill badge
  ctx.fillStyle = palette.accent;
  ctx.fillRect(42, 42, 165, 34);
  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(patch.chassis.toUpperCase(), 58, 65);

  // Genre tag
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(220, 42, 160, 34);
  ctx.fillStyle = '#e4e4e7';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(patch.genre.toUpperCase(), 236, 64);

  // Patch title & author
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px sans-serif';
  ctx.fillText(patch.name.slice(0, 28), 42, 134);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 17px sans-serif';
  ctx.fillText(`PATCH BY ${patch.author.toUpperCase()}`, 42, 166);

  // Stylized waveform box
  const waveX = 42;
  const waveY = 195;
  const waveW = 540;
  const waveH = 165;
  ctx.fillStyle = 'rgba(9,9,11,0.75)';
  ctx.fillRect(waveX, waveY, waveW, waveH);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(waveX, waveY, waveW, waveH);

  ctx.beginPath();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3;
  const cutoffFreq = 2 + patch.params.common.filterCutoff * 8;
  const driveAmt = 1 + patch.params.common.drive * 2.5;
  for (let i = 0; i <= 180; i += 1) {
    const t = i / 180;
    const x = waveX + 12 + t * (waveW - 24);
    const rawWave =
      Math.sin(t * Math.PI * 2 * cutoffFreq) +
      0.4 * Math.sin(t * Math.PI * 2 * cutoffFreq * 2.5 + patch.params.common.filterResonance * 4);
    const shaped = Math.tanh(rawWave * driveAmt) * Math.sin(t * Math.PI);
    const y = waveY + waveH / 2 - shaped * (waveH * 0.38);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Key parameter bars on bottom-left
  const bars = [
    { label: 'CUTOFF', val: patch.params.common.filterCutoff },
    { label: 'RESO', val: patch.params.common.filterResonance },
    { label: 'DRIVE', val: patch.params.common.drive },
    { label: 'REVERB', val: patch.params.common.reverb },
  ];
  bars.forEach((b, idx) => {
    const bx = 42 + idx * 140;
    const by = 392;
    ctx.fillStyle = '#a1a1aa';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`${b.label} ${Math.round(b.val * 100)}%`, bx, by);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(bx, by + 10, 120, 10);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(bx, by + 10, Math.round(120 * b.val), 10);
  });

  // Deterministic visual matrix badge (compact code graphic on right)
  const boxX = 626;
  const boxY = 195;
  const boxSize = 165;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(boxX, boxY, boxSize, boxSize);
  const cells = 11;
  const cellPx = Math.floor((boxSize - 16) / cells);
  let hash = 2166136261;
  for (let i = 0; i < shareUrl.length; i += 1) {
    hash ^= shareUrl.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  ctx.fillStyle = '#09090b';
  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      const corner = (r < 3 && c < 3) || (r < 3 && c > cells - 4) || (r > cells - 4 && c < 3);
      const bit = ((hash >>> ((r * 7 + c * 13) % 24)) & 1) === 1;
      if (corner || bit) {
        ctx.fillRect(boxX + 8 + c * cellPx, boxY + 8 + r * cellPx, cellPx - 1, cellPx - 1);
      }
    }
  }
  ctx.fillStyle = '#a1a1aa';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('URL SHARE PATCH CARD', boxX + 8, boxY + boxSize + 20);

  // Footer watermark
  ctx.fillStyle = '#e4e4e7';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`MADE IN ${studioTitle.toUpperCase()}`, 42, height - 34);

  return canvas.toDataURL('image/png');
}

export function downloadPatchCardPng(patch: FrankenPatch, studioTitle: string): string {
  const shareUrl = buildPatchShareUrl(patch);
  const dataUrl = renderPatchCardPng(patch, studioTitle, shareUrl);
  if (dataUrl && typeof document !== 'undefined') {
    const a = document.createElement('a');
    a.href = dataUrl;
    const slug = patch.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'patch';
    a.download = `bbs-patch-${slug}.png`;
    a.click();
  }
  return shareUrl;
}
