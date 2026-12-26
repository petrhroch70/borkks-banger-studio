export type SkillBranchId = 'rhythm' | 'melody' | 'midi' | 'frankensound' | 'production';

export type AcademyMissionKind = 'hardware' | 'frankensound';

export interface AcademyMissionDefinition {
  id: string;
  kind: AcademyMissionKind;
  titleKey: string;
  descKey: string;
  xpReward: number;
  branch: SkillBranchId;
}

export interface RankInfo {
  id: string;
  name: string;
  minXp: number;
  nextXp: number | null;
}

export interface DailySparkTask {
  id: string;
  category: 'learn' | 'frankensound' | 'play';
  titleKey: string;
  completed: boolean;
  xpReward: number;
}

export interface WeeklyBossChallenge {
  weekKey: string;
  titleKey: string;
  descKey: string;
  hashtag: string;
  xpReward: number;
}

export interface GamificationState {
  xp: number;
  streakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  minutesPlayed: number;
  songsCompleted: number;
  patchesSaved: number;
  completedMissionIds: string[];
  completedWeeklyKeys: string[];
  skillPoints: Record<SkillBranchId, number>; // 0..500 per branch (5 tiers of 100)
  dailyDate: string;
  dailyTasks: DailySparkTask[];
}

export const RANKS: readonly RankInfo[] = [
  { id: 'sound-explorer', name: 'Sound Explorer', minXp: 0, nextXp: 250 },
  { id: 'riff-hunter', name: 'Riff Hunter', minXp: 250, nextXp: 600 },
  { id: 'pixel-alchemist', name: 'Pixel Alchemist', minXp: 600, nextXp: 1100 },
  { id: 'sound-scientist', name: 'Sound Scientist', minXp: 1100, nextXp: 1800 },
  { id: 'groove-architect', name: 'Groove Architect', minXp: 1800, nextXp: 2800 },
  { id: 'banger-boss', name: 'Banger Boss', minXp: 2800, nextXp: null },
];

export const ACADEMY_MISSIONS: readonly AcademyMissionDefinition[] = [
  // 5 Hardware Missions
  {
    id: 'hw-grunge-dynamics',
    kind: 'hardware',
    titleKey: 'academy.missions.hw-grunge-dynamics.title',
    descKey: 'academy.missions.hw-grunge-dynamics.desc',
    xpReward: 120,
    branch: 'rhythm',
  },
  {
    id: 'hw-pitch-bend',
    kind: 'hardware',
    titleKey: 'academy.missions.hw-pitch-bend.title',
    descKey: 'academy.missions.hw-pitch-bend.desc',
    xpReward: 120,
    branch: 'midi',
  },
  {
    id: 'hw-mod-filter',
    kind: 'hardware',
    titleKey: 'academy.missions.hw-mod-filter.title',
    descKey: 'academy.missions.hw-mod-filter.desc',
    xpReward: 120,
    branch: 'midi',
  },
  {
    id: 'hw-octave-leap',
    kind: 'hardware',
    titleKey: 'academy.missions.hw-octave-leap.title',
    descKey: 'academy.missions.hw-octave-leap.desc',
    xpReward: 140,
    branch: 'melody',
  },
  {
    id: 'hw-finger-drums',
    kind: 'hardware',
    titleKey: 'academy.missions.hw-finger-drums.title',
    descKey: 'academy.missions.hw-finger-drums.desc',
    xpReward: 150,
    branch: 'rhythm',
  },
  // 3 Frankensound Missions
  {
    id: 'fs-chip8-boss',
    kind: 'frankensound',
    titleKey: 'academy.missions.fs-chip8-boss.title',
    descKey: 'academy.missions.fs-chip8-boss.desc',
    xpReward: 160,
    branch: 'frankensound',
  },
  {
    id: 'fs-stitch-haunted',
    kind: 'frankensound',
    titleKey: 'academy.missions.fs-stitch-haunted.title',
    descKey: 'academy.missions.fs-stitch-haunted.desc',
    xpReward: 180,
    branch: 'frankensound',
  },
  {
    id: 'fs-ambient-voxel',
    kind: 'frankensound',
    titleKey: 'academy.missions.fs-ambient-voxel.title',
    descKey: 'academy.missions.fs-ambient-voxel.desc',
    xpReward: 150,
    branch: 'frankensound',
  },
];

export const WEEKLY_BOSS_ROTATION: ReadonlyArray<{ titleKey: string; descKey: string }> = [
  { titleKey: 'gamification.weekly.w0.title', descKey: 'gamification.weekly.w0.desc' },
  { titleKey: 'gamification.weekly.w1.title', descKey: 'gamification.weekly.w1.desc' },
  { titleKey: 'gamification.weekly.w2.title', descKey: 'gamification.weekly.w2.desc' },
  { titleKey: 'gamification.weekly.w3.title', descKey: 'gamification.weekly.w3.desc' },
];

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getCurrentWeeklyBoss(): WeeklyBossChallenge {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / 86400000);
  const weekNum = Math.max(1, Math.ceil((dayOfYear + startOfYear.getDay() + 1) / 7));
  const template = WEEKLY_BOSS_ROTATION[weekNum % WEEKLY_BOSS_ROTATION.length]!;
  return {
    weekKey: `${now.getFullYear()}-W${String(weekNum).padStart(2, '0')}`,
    titleKey: template.titleKey,
    descKey: template.descKey,
    hashtag: '#BorkksBanger',
    xpReward: 300,
  };
}

export function getRankForXp(xp: number): RankInfo {
  let current = RANKS[0]!;
  for (const r of RANKS) {
    if (xp >= r.minXp) {
      current = r;
    }
  }
  return current;
}

export function createDailySparkTasks(dateStr: string): DailySparkTask[] {
  return [
    {
      id: `spark-learn-${dateStr}`,
      category: 'learn',
      titleKey: 'gamification.dailyTasks.learn',
      completed: false,
      xpReward: 75,
    },
    {
      id: `spark-franken-${dateStr}`,
      category: 'frankensound',
      titleKey: 'gamification.dailyTasks.frankensound',
      completed: false,
      xpReward: 75,
    },
    {
      id: `spark-play-${dateStr}`,
      category: 'play',
      titleKey: 'gamification.dailyTasks.play',
      completed: false,
      xpReward: 75,
    },
  ];
}

export function createInitialGamificationState(): GamificationState {
  const today = getTodayIsoDate();
  return {
    xp: 0,
    streakDays: 1,
    lastActiveDate: today,
    minutesPlayed: 0,
    songsCompleted: 0,
    patchesSaved: 0,
    completedMissionIds: [],
    completedWeeklyKeys: [],
    skillPoints: {
      rhythm: 0,
      melody: 0,
      midi: 0,
      frankensound: 0,
      production: 0,
    },
    dailyDate: today,
    dailyTasks: createDailySparkTasks(today),
  };
}

/** Ensures streak and Daily Spark reset cleanly on a new calendar day. */
export function normalizeDailyState(state: GamificationState): GamificationState {
  const today = getTodayIsoDate();
  if (state.dailyDate === today) return state;

  const prevDate = new Date(`${state.lastActiveDate}T00:00:00Z`).getTime();
  const todayDate = new Date(`${today}T00:00:00Z`).getTime();
  const diffDays = Math.round((todayDate - prevDate) / 86400000);
  const nextStreak = diffDays === 1 ? state.streakDays + 1 : diffDays <= 0 ? state.streakDays : 1;

  return {
    ...state,
    streakDays: nextStreak,
    lastActiveDate: today,
    dailyDate: today,
    dailyTasks: createDailySparkTasks(today),
  };
}
