import type { SongSectionLabel } from '../../assets/songs/types';

export type HitGrade = 'perfect' | 'great' | 'good' | 'miss';

export interface SectionAccuracy {
  section: SongSectionLabel;
  hits: number;
  total: number;
  percent: number;
}

export interface LearnSessionResult {
  songId: string;
  songTitle: string;
  score: number;
  accuracyPercent: number;
  maxCombo: number;
  perfectCount: number;
  greatCount: number;
  goodCount: number;
  missCount: number;
  sections: SectionAccuracy[];
  isNewRecord: boolean;
  completedAt: number;
}

export interface SongBestRecord {
  songId: string;
  bestAccuracy: number;
  bestScore: number;
  bestCombo: number;
  plays: number;
  updatedAt: number;
}

export function gradeTimingDelta(absDeltaSec: number): HitGrade {
  if (absDeltaSec <= 0.07) return 'perfect';
  if (absDeltaSec <= 0.14) return 'great';
  if (absDeltaSec <= 0.22) return 'good';
  return 'miss';
}

export function scoreForGrade(grade: HitGrade): number {
  switch (grade) {
    case 'perfect':
      return 100;
    case 'great':
      return 75;
    case 'good':
      return 40;
    case 'miss':
      return 0;
  }
}

export function buildSectionBreakdown(
  counts: Readonly<Record<SongSectionLabel, { hits: number; total: number }>>
): SectionAccuracy[] {
  const order: SongSectionLabel[] = ['intro', 'riff', 'verse', 'chorus', 'solo'];
  const list: SectionAccuracy[] = [];
  for (const sec of order) {
    const entry = counts[sec];
    if (!entry || entry.total === 0) continue;
    list.push({
      section: sec,
      hits: entry.hits,
      total: entry.total,
      percent: Math.round((entry.hits / entry.total) * 100),
    });
  }
  return list;
}
