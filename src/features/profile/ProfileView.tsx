import {
  Check,
  Clock,
  Flame,
  HardDrive,
  Music,
  Plus,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getCurrentWeeklyBoss,
  getRankForXp,
  RANKS,
  type SkillBranchId,
} from '../../core/gamification/gamificationEngine';
import {
  ACCENT_THEMES,
  useProfileStore,
  type AccentThemeId,
} from '../../store/useProfileStore';
import { useStudioStore } from '../../store/useStudioStore';

const AVAILABLE_GENRES = [
  'Game OST',
  'Metal',
  'Nu-Metal',
  'Grunge',
  'Rock',
  'Punk',
  'Ambient',
  'Classic',
] as const;

const SKILL_BRANCHES: readonly SkillBranchId[] = [
  'rhythm',
  'melody',
  'midi',
  'frankensound',
  'production',
];

export function ProfileView() {
  const { t } = useTranslation();
  const [newName, setNewName] = useState('');
  const [licenseKeyInput, setLicenseKeyInput] = useState('');
  const [licenseMsg, setLicenseMsg] = useState<string | null>(null);

  const profiles = useProfileStore((s) => s.profiles);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const setActiveProfile = useProfileStore((s) => s.setActiveProfile);
  const createProfile = useProfileStore((s) => s.createProfile);
  const updateActiveAccent = useProfileStore((s) => s.updateActiveAccent);
  const toggleFavoriteGenre = useProfileStore((s) => s.toggleFavoriteGenre);

  const storageBackend = useStudioStore((s) => s.storageBackend);
  const license = useStudioStore((s) => s.snapshot.license);
  const gam = useStudioStore((s) => s.snapshot.gamification);
  const claimWeeklyBossChallenge = useStudioStore((s) => s.claimWeeklyBossChallenge);
  const setDevLicenseSimulation = useStudioStore((s) => s.setDevLicenseSimulation);
  const activateOfflineProKey = useStudioStore((s) => s.activateOfflineProKey);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0]!;
  const theme = ACCENT_THEMES[activeProfile.accent];
  const currentRank = getRankForXp(gam.xp);
  const weeklyBoss = getCurrentWeeklyBoss();
  const weeklyCleared = gam.completedWeeklyKeys.includes(weeklyBoss.weekKey);

  const rankProgressPct =
    currentRank.nextXp !== null
      ? Math.min(
          100,
          Math.round(((gam.xp - currentRank.minXp) / (currentRank.nextXp - currentRank.minXp)) * 100)
        )
      : 100;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await createProfile(newName);
    setNewName('');
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 p-4">
      {/* Top Hero Banner: Active Rank, XP Progress, Streak & Stats */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${theme.badgeClass}`}>
                {currentRank.name}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-black text-amber-300">
                <Flame className="h-3 w-3" />
                {t('gamification.streak', { days: gam.streakDays })}
              </span>
            </div>
            <h2 className="mt-1.5 text-2xl font-black tracking-tight text-white">
              {activeProfile.studioTitle}
            </h2>
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-center">
              <div className="font-mono text-lg font-black" style={{ color: theme.hex }}>
                {gam.xp} XP
              </div>
              <div className="text-[10px] text-zinc-500">{t('gamification.totalXp')}</div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-center">
              <div className="inline-flex items-center gap-1 font-mono text-lg font-black text-zinc-100">
                <Clock className="h-4 w-4 text-cyan-400" />
                {gam.minutesPlayed}
              </div>
              <div className="text-[10px] text-zinc-500">{t('gamification.minutesPlayed')}</div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-center">
              <div className="inline-flex items-center gap-1 font-mono text-lg font-black text-zinc-100">
                <Music className="h-4 w-4 text-emerald-400" />
                {gam.songsCompleted}
              </div>
              <div className="text-[10px] text-zinc-500">{t('gamification.songsDone')}</div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-center">
              <div className="inline-flex items-center gap-1 font-mono text-lg font-black text-zinc-100">
                <Trophy className="h-4 w-4 text-amber-400" />
                {gam.completedMissionIds.length}/8
              </div>
              <div className="text-[10px] text-zinc-500">{t('gamification.missionsDone')}</div>
            </div>
          </div>
        </div>

        {/* XP Rank Progress Bar */}
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-[11px] font-bold text-zinc-400">
            <span>{currentRank.name}</span>
            <span>
              {currentRank.nextXp !== null
                ? `${gam.xp} / ${currentRank.nextXp} XP`
                : t('gamification.maxRank')}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-zinc-950">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${rankProgressPct}%`, backgroundColor: theme.hex }}
            />
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-1 text-[10px] text-zinc-500">
            {RANKS.map((r) => (
              <span
                key={r.id}
                className={gam.xp >= r.minXp ? 'font-bold text-zinc-200' : 'text-zinc-600'}
              >
                {r.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Middle Row: Daily Spark + Weekly Boss Challenge + Skill Tree */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Daily Spark + Weekly Boss */}
        <div className="space-y-4 lg:col-span-5">
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-zinc-100">
              <Zap className="h-4 w-4 text-amber-400" />
              {t('gamification.dailySparkTitle')}
            </h3>
            <div className="space-y-2">
              {gam.dailyTasks.map((task) => (
                <div
                  key={task.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                    task.completed
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-zinc-800 bg-zinc-950/70 text-zinc-300'
                  }`}
                >
                  <span>{t(task.titleKey)}</span>
                  <span className="font-mono text-[10px] font-bold">
                    {task.completed ? '✓' : `+${task.xpReward} XP`}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Weekly Boss Challenge */}
          <section className="rounded-2xl border border-fuchsia-500/40 bg-gradient-to-br from-fuchsia-950/35 via-zinc-900 to-zinc-950 p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-fuchsia-300">
                {t('gamification.weeklyBossLabel')} • {weeklyBoss.weekKey}
              </span>
              <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-fuchsia-200">
                {weeklyBoss.hashtag}
              </span>
            </div>
            <h3 className="mt-1.5 text-base font-black text-white">{t(weeklyBoss.titleKey)}</h3>
            <p className="mt-1 text-xs text-zinc-300">{t(weeklyBoss.descKey)}</p>
            <button
              type="button"
              disabled={weeklyCleared}
              onClick={() => void claimWeeklyBossChallenge()}
              className={`mt-3 rounded-xl px-4 py-2 text-xs font-black uppercase transition ${
                weeklyCleared
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'bg-fuchsia-500 text-zinc-950 hover:bg-fuchsia-400'
              }`}
            >
              {weeklyCleared
                ? t('gamification.weeklyCleared')
                : `${t('gamification.claimWeekly')} (+${weeklyBoss.xpReward} XP)`}
            </button>
          </section>
        </div>

        {/* 5-Branch Interactive Skill Tree */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 lg:col-span-7">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-zinc-100">
            <Trophy className={`h-4 w-4 ${theme.textClass}`} />
            {t('gamification.skillTreeTitle')}
          </h3>
          <div className="space-y-3">
            {SKILL_BRANCHES.map((branch) => {
              const pts = gam.skillPoints[branch] ?? 0;
              const level = Math.min(5, Math.floor(pts / 100));
              const pct = Math.min(100, Math.round((pts / 500) * 100));
              return (
                <div key={branch} className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-100">
                      {t(`gamification.branches.${branch}`)}
                    </span>
                    <span className="font-mono text-[11px]" style={{ color: theme.hex }}>
                      LVL {level}/5 ({pts} XP)
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((tier) => (
                      <div
                        key={tier}
                        className={`h-2.5 rounded-full transition ${
                          tier <= level ? '' : 'bg-zinc-800'
                        }`}
                        style={tier <= level ? { backgroundColor: theme.hex } : undefined}
                      />
                    ))}
                  </div>
                  <div className="mt-1 text-right text-[10px] text-zinc-500">{pct}%</div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Row: Profile Switcher + Studio Accent & License */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-zinc-100">
            <User className={`h-4 w-4 ${theme.textClass}`} />
            {t('profile.activeProfile')}
          </h2>

          <div className="space-y-2">
            {profiles.map((profile) => {
              const selected = profile.id === activeProfile.id;
              const pTheme = ACCENT_THEMES[profile.accent];
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => void setActiveProfile(profile.id)}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                    selected
                      ? 'border-cyan-400/70 bg-zinc-800/90'
                      : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: pTheme.hex }}
                      />
                      <span className="font-bold text-zinc-100">{profile.name}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-400">{profile.studioTitle}</div>
                  </div>
                  {selected && <Check className="h-4 w-4 text-emerald-400" />}
                </button>
              );
            })}
          </div>

          <form onSubmit={(e) => void handleCreate(e)} className="mt-4 flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('profile.namePlaceholder')}
              className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold ${theme.buttonClass}`}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('profile.add')}
            </button>
          </form>
        </section>

        <section className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
          <div>
            <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
              <Sparkles className={`h-3.5 w-3.5 ${theme.textClass}`} />
              {t('profile.accentColor')}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ACCENT_THEMES) as AccentThemeId[]).map((accentId) => {
                const cfg = ACCENT_THEMES[accentId];
                const active = activeProfile.accent === accentId;
                return (
                  <button
                    key={accentId}
                    type="button"
                    onClick={() => void updateActiveAccent(accentId)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-zinc-200 bg-zinc-800 text-white'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: cfg.hex }} />
                    <span>{cfg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
              {t('profile.favoriteGenres')}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABLE_GENRES.map((genre) => {
                const active = activeProfile.favoriteGenres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => void toggleFavoriteGenre(genre)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? theme.badgeClass
                        : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {t(`genres.${genre}`)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                <span>{t('profile.licenseStatus')}</span>
              </div>
              <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-black uppercase text-amber-300">
                {license.devUnlockAll ? 'DEV PRO' : license.tier.toUpperCase()}
              </span>
            </div>

            <p className="text-zinc-400">
              {license.devUnlockAll
                ? t('profile.devUnlocked')
                : license.licenseKeyMasked
                  ? `${t('profile.tierLabel')}: PRO (${license.licenseKeyMasked})`
                  : `${t('profile.tierLabel')}: ${license.tier.toUpperCase()}`}
            </p>

            {/* Dev / Borkk Home Free vs PRO Simulator */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDevLicenseSimulation(false)}
                className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                  !license.devUnlockAll
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                }`}
              >
                {t('profile.simulateFree')}
              </button>
              <button
                type="button"
                onClick={() => setDevLicenseSimulation(true)}
                className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                  license.devUnlockAll
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                }`}
              >
                {t('profile.simulatePro')}
              </button>
            </div>

            {/* Offline Indie License Key Input */}
            <div className="flex gap-1.5">
              <input
                type="text"
                value={licenseKeyInput}
                onChange={(e) => setLicenseKeyInput(e.target.value)}
                placeholder="BBS-PRO-XXXX-XXXX-XXXX"
                className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-zinc-100"
              />
              <button
                type="button"
                onClick={() => {
                  const ok = activateOfflineProKey(licenseKeyInput);
                  setLicenseMsg(ok ? t('profile.keyActivated') : t('profile.keyInvalid'));
                  if (ok) setLicenseKeyInput('');
                }}
                className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-black text-zinc-950 hover:bg-amber-300"
              >
                {t('profile.activateKey')}
              </button>
            </div>
            {licenseMsg && <div className="text-[11px] text-cyan-300">{licenseMsg}</div>}

            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
              <HardDrive className="h-3.5 w-3.5" />
              <span>
                {t('profile.storageBackend')}:{' '}
                <strong className="text-zinc-300">{storageBackend}</strong>
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
