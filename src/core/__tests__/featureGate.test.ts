import { describe, expect, it } from 'vitest';
import { FeatureGate } from '../licensing/FeatureGate';

describe('FeatureGate licensing model', () => {
  it('allows core features in FREE mode while gating PRO & DLC features', () => {
    const gate = new FeatureGate({ tier: 'free', devUnlockAll: false });
    expect(gate.isAllowed('core.play')).toBe(true);
    expect(gate.isAllowed('core.studio_8track')).toBe(true);
    expect(gate.isAllowed('core.wav_export')).toBe(true);
    expect(gate.canAccess('pro.vst3_clap_host')).toEqual({
      allowed: false,
      reason: 'pro_required',
      devOverride: false,
    });
    expect(gate.canAccess('dlc.metal_djent_pack')).toEqual({
      allowed: false,
      reason: 'dlc_required',
      devOverride: false,
    });
  });

  it('unlocks all PRO features in PRO mode', () => {
    const gate = new FeatureGate({
      tier: 'pro',
      ownedDlcPacks: ['dlc.metal_djent_pack'],
      devUnlockAll: false,
    });
    expect(gate.isAllowed('pro.vst3_clap_host')).toBe(true);
    expect(gate.isAllowed('pro.stems_export')).toBe(true);
    expect(gate.isAllowed('pro.studio_unlimited_tracks')).toBe(true);
    expect(gate.isAllowed('dlc.metal_djent_pack')).toBe(true);
    expect(gate.isAllowed('dlc.fnaf_horror_glitch_pack')).toBe(false);
  });

  it('unlocks everything when devUnlockAll is enabled', () => {
    const gate = new FeatureGate({ tier: 'free', devUnlockAll: true });
    expect(gate.isAllowed('pro.vst3_clap_host')).toBe(true);
    expect(gate.isAllowed('dlc.fnaf_horror_glitch_pack')).toBe(true);
    expect(gate.canAccess('pro.stems_export').devOverride).toBe(true);
  });
});
