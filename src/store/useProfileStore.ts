import { create } from 'zustand';
import { getStudioRuntime } from '../core/runtime/StudioRuntime';

export type AccentThemeId = 'neon-cyan' | 'crimson-metal' | 'pixel-violet' | 'toxic-acid';

export interface AccentThemeConfig {
  id: AccentThemeId;
  label: string;
  hex: string;
  ringClass: string;
  badgeClass: string;
  buttonClass: string;
  textClass: string;
}

export const ACCENT_THEMES: Readonly<Record<AccentThemeId, AccentThemeConfig>> = {
  'neon-cyan': {
    id: 'neon-cyan',
    label: 'Neon Cyan',
    hex: '#22d3ee',
    ringClass: 'ring-cyan-400/60 border-cyan-400/50',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    buttonClass: 'bg-cyan-500 hover:bg-cyan-400 text-zinc-950',
    textClass: 'text-cyan-400',
  },
  'crimson-metal': {
    id: 'crimson-metal',
    label: 'Crimson Metal',
    hex: '#f43f5e',
    ringClass: 'ring-rose-500/60 border-rose-500/50',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    buttonClass: 'bg-rose-500 hover:bg-rose-400 text-zinc-950',
    textClass: 'text-rose-400',
  },
  'pixel-violet': {
    id: 'pixel-violet',
    label: 'Pixel Violet',
    hex: '#a855f7',
    ringClass: 'ring-purple-500/60 border-purple-500/50',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    buttonClass: 'bg-purple-500 hover:bg-purple-400 text-zinc-950',
    textClass: 'text-purple-400',
  },
  'toxic-acid': {
    id: 'toxic-acid',
    label: 'Toxic Acid',
    hex: '#84cc16',
    ringClass: 'ring-lime-400/60 border-lime-400/50',
    badgeClass: 'bg-lime-500/15 text-lime-300 border-lime-500/30',
    buttonClass: 'bg-lime-400 hover:bg-lime-300 text-zinc-950',
    textClass: 'text-lime-400',
  },
};

export interface UserProfile {
  id: string;
  name: string;
  studioTitle: string;
  accent: AccentThemeId;
  favoriteGenres: string[];
  xp: number;
  rank: string;
  latencyOffsetMs?: number;
}

export const DEFAULT_BORKK_PROFILE: UserProfile = {
  id: 'borkk',
  name: 'Borkk',
  studioTitle: "BORKK'S BANGER STUDIO",
  accent: 'neon-cyan',
  favoriteGenres: ['Game OST', 'Metal', 'Nu-Metal', 'Grunge', 'Punk'],
  xp: 0,
  rank: 'Sound Explorer',
};

const STORAGE_NS = 'profiles';
const STORAGE_KEY = 'state-v1';

interface PersistedProfileState {
  profiles: UserProfile[];
  activeProfileId: string;
}

interface ProfileStoreState {
  profiles: UserProfile[];
  activeProfileId: string;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  getActiveProfile: () => UserProfile;
  setActiveProfile: (id: string) => Promise<void>;
  createProfile: (name: string, accent?: AccentThemeId) => Promise<void>;
  updateActiveAccent: (accent: AccentThemeId) => Promise<void>;
  updateLatencyOffsetMs: (ms: number) => Promise<void>;
  toggleFavoriteGenre: (genre: string) => Promise<void>;
}

function makeStudioTitle(name: string): string {
  const clean = name.trim();
  if (!clean) return "BORKK'S BANGER STUDIO";
  const upper = clean.toUpperCase();
  return upper.endsWith('S') ? `${upper}' BANGER STUDIO` : `${upper}'S BANGER STUDIO`;
}

export const useProfileStore = create<ProfileStoreState>((set, get) => ({
  profiles: [DEFAULT_BORKK_PROFILE],
  activeProfileId: DEFAULT_BORKK_PROFILE.id,
  hydrated: false,

  hydrate: async () => {
    if (get().hydrated) return;
    const runtime = getStudioRuntime();
    const saved = await runtime.storage.get<PersistedProfileState>(STORAGE_NS, STORAGE_KEY);
    if (saved && Array.isArray(saved.profiles) && saved.profiles.length > 0) {
      set({
        profiles: saved.profiles,
        activeProfileId: saved.activeProfileId || saved.profiles[0]!.id,
        hydrated: true,
      });
    } else {
      set({ hydrated: true });
    }
  },

  getActiveProfile: () => {
    const { profiles, activeProfileId } = get();
    return profiles.find((p) => p.id === activeProfileId) ?? DEFAULT_BORKK_PROFILE;
  },

  setActiveProfile: async (id: string) => {
    const { profiles } = get();
    const found = profiles.find((p) => p.id === id);
    if (!found) return;
    set({ activeProfileId: found.id });
    const runtime = getStudioRuntime();
    runtime.updateWelcomeBanner(found.studioTitle);
    await runtime.storage.set<PersistedProfileState>(STORAGE_NS, STORAGE_KEY, {
      profiles,
      activeProfileId: found.id,
    });
  },

  createProfile: async (name: string, accent: AccentThemeId = 'crimson-metal') => {
    const clean = name.trim();
    if (!clean) return;
    const id = `${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const nextProfile: UserProfile = {
      id,
      name: clean,
      studioTitle: makeStudioTitle(clean),
      accent,
      favoriteGenres: ['Game OST', 'Rock'],
      xp: 0,
      rank: 'Sound Explorer',
    };
    const nextProfiles = [...get().profiles, nextProfile];
    set({ profiles: nextProfiles, activeProfileId: nextProfile.id });
    const runtime = getStudioRuntime();
    runtime.updateWelcomeBanner(nextProfile.studioTitle);
    await runtime.storage.set<PersistedProfileState>(STORAGE_NS, STORAGE_KEY, {
      profiles: nextProfiles,
      activeProfileId: nextProfile.id,
    });
  },

  updateActiveAccent: async (accent: AccentThemeId) => {
    const { profiles, activeProfileId } = get();
    const nextProfiles = profiles.map((p) => (p.id === activeProfileId ? { ...p, accent } : p));
    set({ profiles: nextProfiles });
    await getStudioRuntime().storage.set<PersistedProfileState>(STORAGE_NS, STORAGE_KEY, {
      profiles: nextProfiles,
      activeProfileId,
    });
  },

  updateLatencyOffsetMs: async (ms: number) => {
    const { profiles, activeProfileId } = get();
    const safe = Math.max(-150, Math.min(250, Math.round(ms)));
    const nextProfiles = profiles.map((p) =>
      p.id === activeProfileId ? { ...p, latencyOffsetMs: safe } : p
    );
    set({ profiles: nextProfiles });
    await getStudioRuntime().storage.set<PersistedProfileState>(STORAGE_NS, STORAGE_KEY, {
      profiles: nextProfiles,
      activeProfileId,
    });
  },

  toggleFavoriteGenre: async (genre: string) => {
    const { profiles, activeProfileId } = get();
    const nextProfiles = profiles.map((p) => {
      if (p.id !== activeProfileId) return p;
      const exists = p.favoriteGenres.includes(genre);
      const favoriteGenres = exists
        ? p.favoriteGenres.filter((g) => g !== genre)
        : [...p.favoriteGenres, genre];
      return { ...p, favoriteGenres };
    });
    set({ profiles: nextProfiles });
    await getStudioRuntime().storage.set<PersistedProfileState>(STORAGE_NS, STORAGE_KEY, {
      profiles: nextProfiles,
      activeProfileId,
    });
  },
}));
