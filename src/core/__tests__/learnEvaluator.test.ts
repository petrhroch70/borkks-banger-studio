import { describe, expect, it } from 'vitest';
import {
  buildSectionBreakdown,
  gradeTimingDelta,
  scoreForGrade,
} from '../learn/learnEvaluator';

describe('learnEvaluator — timing grades, scores, and section breakdown', () => {
  it('grades timing deltas cleanly across Perfect/Great/Good/Miss thresholds', () => {
    expect(gradeTimingDelta(0.02)).toBe('perfect');
    expect(gradeTimingDelta(0.07)).toBe('perfect');
    expect(gradeTimingDelta(0.11)).toBe('great');
    expect(gradeTimingDelta(0.19)).toBe('good');
    expect(gradeTimingDelta(0.35)).toBe('miss');
  });

  it('returns monotonic scores for hit grades', () => {
    expect(scoreForGrade('perfect')).toBe(100);
    expect(scoreForGrade('great')).toBe(75);
    expect(scoreForGrade('good')).toBe(40);
    expect(scoreForGrade('miss')).toBe(0);
  });

  it('builds ordered section accuracy breakdown skipping empty sections', () => {
    const breakdown = buildSectionBreakdown({
      intro: { hits: 4, total: 4 },
      riff: { hits: 0, total: 0 },
      verse: { hits: 6, total: 8 },
      chorus: { hits: 9, total: 10 },
      solo: { hits: 0, total: 0 },
    });
    expect(breakdown.map((b) => b.section)).toEqual(['intro', 'verse', 'chorus']);
    expect(breakdown[0]?.percent).toBe(100);
    expect(breakdown[1]?.percent).toBe(75);
    expect(breakdown[2]?.percent).toBe(90);
  });
});
