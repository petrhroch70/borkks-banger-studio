/**
 * Licensing & FeatureGate layer (SPEC.md Section 3B — Ethical Freemium Model).
 * - Core learning & creation features are ALWAYS FREE.
 * - PRO ("Banger Pass") unlocks native VST3/CLAP, 4K watermark-free Reels, Cloud Sync, 16+ tracks & Stems.
 * - In development mode (`import.meta.env.DEV`), ALL features are unlocked automatically.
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

export class FeatureGate {
  private tier: LicenseTier;
  private ownedDlcPacks: Set<string>;
  private readonly devUnlockAll: boolean;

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
}
