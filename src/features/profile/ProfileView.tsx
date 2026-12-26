import { Check, HardDrive, Plus, ShieldCheck, Sparkles, User } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  'EDM',
] as const;

export function ProfileView() {
  const { t } = useTranslation();
  const [newName, setNewName] = useState('');

  const profiles = useProfileStore((s) => s.profiles);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const setActiveProfile = useProfileStore((s) => s.setActiveProfile);
  const createProfile = useProfileStore((s) => s.createProfile);
  const updateActiveAccent = useProfileStore((s) => s.updateActiveAccent);
  const toggleFavoriteGenre = useProfileStore((s) => s.toggleFavoriteGenre);

  const storageBackend = useStudioStore((s) => s.storageBackend);
  const licenseTier = useStudioStore((s) => s.licenseTier);
  const devUnlockAll = useStudioStore((s) => s.devUnlockAll);

  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0]!;
  const theme = ACCENT_THEMES[activeProfile.accent];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await createProfile(newName);
    setNewName('');
  };

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 p-4 md:grid-cols-2">
      {/* Profiles Switcher & Creator */}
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
                    <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400">
                      {profile.rank}
                    </span>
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

      {/* Customization & System Info */}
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
                  {genre}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            <span>{t('profile.licenseStatus')}</span>
          </div>
          <p className="mt-1 text-zinc-400">
            {devUnlockAll
              ? t('profile.devUnlocked')
              : `${t('profile.tierLabel')}: ${licenseTier.toUpperCase()}`}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-500">
            <HardDrive className="h-3.5 w-3.5" />
            <span>
              {t('profile.storageBackend')}: <strong className="text-zinc-300">{storageBackend}</strong>
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
