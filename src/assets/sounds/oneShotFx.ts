export type OneShotFxKind =
  | 'riser'
  | 'bassDrop'
  | 'scratch'
  | 'horrorScreech'
  | 'staticBurst'
  | 'coin8bit'
  | 'laser8bit'
  | 'powerUp8bit'
  | 'bossHit'
  | 'cinematicBoom'
  | 'subDrop'
  | 'glitchStutter'
  | 'reverseCrash'
  | 'vocalYeah'
  | 'vocalHey'
  | 'gameOver'
  | 'cyberAlarm'
  | 'industrialClang'
  | 'airhorn'
  | 'vinylCrackle';

export interface OneShotFxSpec {
  id: OneShotFxKind;
  labelKey: string;
  color: string;
}

/** 20 procedural One-Shot FX & Samples (zero external asset URLs, 100% offline). */
export const ONE_SHOT_FX_BANK: readonly OneShotFxSpec[] = [
  { id: 'riser', labelKey: 'oneShots.riser', color: '#22d3ee' },
  { id: 'bassDrop', labelKey: 'oneShots.bassDrop', color: '#f43f5e' },
  { id: 'scratch', labelKey: 'oneShots.scratch', color: '#f97316' },
  { id: 'horrorScreech', labelKey: 'oneShots.horrorScreech', color: '#a855f7' },
  { id: 'staticBurst', labelKey: 'oneShots.staticBurst', color: '#71717a' },
  { id: 'coin8bit', labelKey: 'oneShots.coin8bit', color: '#facc15' },
  { id: 'laser8bit', labelKey: 'oneShots.laser8bit', color: '#4ade80' },
  { id: 'powerUp8bit', labelKey: 'oneShots.powerUp8bit', color: '#38bdf8' },
  { id: 'bossHit', labelKey: 'oneShots.bossHit', color: '#ef4444' },
  { id: 'cinematicBoom', labelKey: 'oneShots.cinematicBoom', color: '#dc2626' },
  { id: 'subDrop', labelKey: 'oneShots.subDrop', color: '#10b981' },
  { id: 'glitchStutter', labelKey: 'oneShots.glitchStutter', color: '#e879f9' },
  { id: 'reverseCrash', labelKey: 'oneShots.reverseCrash', color: '#fbbf24' },
  { id: 'vocalYeah', labelKey: 'oneShots.vocalYeah', color: '#fb7185' },
  { id: 'vocalHey', labelKey: 'oneShots.vocalHey', color: '#f472b6' },
  { id: 'gameOver', labelKey: 'oneShots.gameOver', color: '#818cf8' },
  { id: 'cyberAlarm', labelKey: 'oneShots.cyberAlarm', color: '#f59e0b' },
  { id: 'industrialClang', labelKey: 'oneShots.industrialClang', color: '#94a3b8' },
  { id: 'airhorn', labelKey: 'oneShots.airhorn', color: '#06b6d4' },
  { id: 'vinylCrackle', labelKey: 'oneShots.vinylCrackle', color: '#d97706' },
];
