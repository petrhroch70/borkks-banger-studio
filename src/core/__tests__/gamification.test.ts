import { describe, expect, it } from 'vitest';
import {
  createInitialGamificationState,
  getCurrentWeeklyBoss,
  getRankForXp,
  normalizeDailyState,
  RANKS,
} from '../gamification/gamificationEngine';

describe('Gamification engine', () => {
  it('maps XP accurately across all 6 ranks', () => {
    expect(RANKS).toHaveLength(6);
    expect(getRankForXp(0).name).toBe('Sound Explorer');
    expect(getRankForXp(250).name).toBe('Riff Hunter');
    expect(getRankForXp(650).name).toBe('Pixel Alchemist');
    expect(getRankForXp(1200).name).toBe('Sound Scientist');
    expect(getRankForXp(1900).name).toBe('Groove Architect');
    expect(getRankForXp(3000).name).toBe('Banger Boss');
    expect(getRankForXp(3000).nextXp).toBeNull();
  });

  it('creates 3 Daily Spark tasks and increments streak on consecutive day', () => {
    const state = createInitialGamificationState();
    expect(state.dailyTasks).toHaveLength(3);

    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const simulated = normalizeDailyState({
      ...state,
      streakDays: 4,
      lastActiveDate: yesterday,
      dailyDate: yesterday,
    });
    expect(simulated.streakDays).toBe(5);
    expect(simulated.dailyTasks).toHaveLength(3);
  });

  it('generates deterministic Weekly Boss Challenge', () => {
    const a = getCurrentWeeklyBoss();
    const b = getCurrentWeeklyBoss();
    expect(a).toEqual(b);
    expect(a.hashtag).toBe('#BorkksBanger');
    expect(a.xpReward).toBeGreaterThan(0);
  });
});
