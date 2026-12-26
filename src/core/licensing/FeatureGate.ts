/**
 * Licensing & FeatureGate layer (SPEC.md Section 3B — Ethical Freemium Model).
 * - Core learning & creation features are ALWAYS FREE.
 * - PRO ("Banger Pass") unlocks native VST3/CLAP, 1080p/4K watermark-free Reels, Cloud Sync, 16 tracks & Stems.
 * - Supports deterministic offline indie keys `BBS-PRO-XXXX-XXXX-XXXX` + dev Free/PRO simulator.
 */

export type LicenseTier = 'free' | 'pro';

export type FeatureKey =
  | 'core.play'
  | 'core.frankensound'
  | 'core.learn'
  | 'core.studio_8track'
  | 'core.midi_all_devices'
  | 'core.sf2_import'
  | 'core.mid_import'
  | 'core.wav_export'
  | 'core.reels_720p'
  | 'pro.vst3_clap_host'
  | 'pro.reels_4k_no_watermark'
  | 'pro.cloud_sync'
  | 'pro.studio_unlimited_tracks'
  | 'pro.stems_export'
  | 'dlc.metal_djent_pack'
  | 'dlc.retro_rpg_boss_pack'
  | 'dlc.fnaf_horror_glitch_pack';

export interface FeatureAccessResult {
  allowed: boolean;
  reason?: 'pro_required' | 'dlc_required';
  devOverride: boolean;
}

export interface LicenseSnapshot {
  tier: LicenseTier;
  ownedDlcPacks: string[];
  devUnlockAll: boolean;
  licenseKeyMasked: string | null;
}

const FREE_FEATURES = new Set<FeatureKey>([
  'core.play',
  'core.frankensound',
  'core.learn',
  'core.studio_8track',
  'core.midi_all_devices',
  'core.sf2_import',
  'core.mid_import',
  'core.wav_export',
  'core.reels_720p',
]);

const PRO_FEATURES = new Set<FeatureKey>([
  'pro.vst3_clap_host',
  'pro.reels_4k_no_watermark',
  'pro.cloud_sync',
  'pro.studio_unlimited_tracks',
  'pro.stems_export',
]);

function computeKeyChecksum4(part1: string, part2: string): string {
  const input = `BBS-INDIE-SALT::${part1}-${part2}`;
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

/** Generate a valid deterministic offline indie key `BBS-PRO-XXXX-XXXX-XXXX`. */
export function generateOfflineProKey(part1: string, part2: string): string {
  const p1 = part1.toUpperCase().replace(/[^A-Z0-9]/g, '').padEnd(4, 'X').slice(0, 4);
  const p2 = part2.toUpperCase().replace(/[^A-Z0-9]/g, '').padEnd(4, '9').slice(0, 4);
  const chk = computeKeyChecksum4(p1, p2);
  return `BBS-PRO-${p1}-${p2}-${chk}`;
}

/** Validate offline indie key format `BBS-PRO-XXXX-XXXX-XXXX` with deterministic checksum. */
export function validateOfflineProKey(rawKey: string): boolean {
  const clean = rawKey.trim().toUpperCase();
  const match = /^BBS-PRO-([A-Z0-9]{4})-([A-Z0-9]{4})-([0-9A-F]{4})$/.exec(clean);
  if (!match) return false;
  const expected = computeKeyChecksum4(match[1]!, match[2]!);
  return match[3] === expected;
}

/** Remote verification stub ready for LemonSqueezy / Stripe endpoint integration. */
export async function verifyRemoteLicense(
  licenseKey: string
): Promise<{ valid: boolean; tier: LicenseTier }> {
  const ok = validateOfflineProKey(licenseKey);
  return { valid: ok, tier: ok ? 'pro' : 'free' };
}

export class FeatureGate {
  private tier: LicenseTier;
  private ownedDlcPacks: Set<string>;
  private devUnlockAll: boolean;
  private licenseKeyMasked: string | null = null;

  constructor(options?: { tier?: LicenseTier; ownedDlcPacks?: string[]; devUnlockAll?: boolean }) {
    const isDev = typeof import.meta !== 'undefined' && Boolean(import.meta.env?.DEV);
    this.devUnlockAll = options?.devUnlockAll ?? isDev;
    this.tier = options?.tier ?? (this.devUnlockAll ? 'pro' : 'free');
    this.ownedDlcPacks = new Set(options?.ownedDlcPacks ?? []);
  }

  getSnapshot(): LicenseSnapshot {
    return {
      tier: this.tier,
      ownedDlcPacks: Array.from(this.ownedDlcPacks),
      devUnlockAll: this.devUnlockAll,
      licenseKeyMasked: this.licenseKeyMasked,
    };
  }

  canAccess(feature: FeatureKey): FeatureAccessResult {
    if (this.devUnlockAll) {
      return { allowed: true, devOverride: true };
    }
    if (FREE_FEATURES.has(feature)) {
      return { allowed: true, devOverride: false };
    }
    if (PRO_FEATURES.has(feature)) {
      return this.tier === 'pro'
        ? { allowed: true, devOverride: false }
        : { allowed: false, reason: 'pro_required', devOverride: false };
    }
    return this.ownedDlcPacks.has(feature)
      ? { allowed: true, devOverride: false }
      : { allowed: false, reason: 'dlc_required', devOverride: false };
  }

  isAllowed(feature: FeatureKey): boolean {
    return this.canAccess(feature).allowed;
  }

  setLicense(tier: LicenseTier, ownedDlcPacks: string[] = []): void {
    this.tier = tier;
    this.ownedDlcPacks = new Set(ownedDlcPacks);
  }

  /** Developer / Borkk Home toggle to test FREE vs PRO experience live. */
  setDevUnlockOverride(enabled: boolean): void {
    this.devUnlockAll = enabled;
    if (!enabled && !this.licenseKeyMasked) {
      this.tier = 'free';
    }
  }

  activateOfflineKey(rawKey: string): boolean {
    if (!validateOfflineProKey(rawKey)) return false;
    const clean = rawKey.trim().toUpperCase();
    this.tier = 'pro';
    this.licenseKeyMasked = `BBS-PRO-****-****-${clean.slice(-4)}`;
    return true;
  }
}
