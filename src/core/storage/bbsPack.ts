import type { LearnSong } from '../../assets/songs/types';
import type { FrankenPatch } from '../frankensound/types';

export interface BbsPackBundle {
  format: 'bbspack';
  version: 1;
  name: string;
  author: string;
  createdAt: number;
  frankenPatches: FrankenPatch[];
  songs: LearnSong[];
}

export function createBbsPackBlob(
  name: string,
  author: string,
  frankenPatches: FrankenPatch[],
  songs: LearnSong[]
): Blob {
  const payload: BbsPackBundle = {
    format: 'bbspack',
    version: 1,
    name: name.trim() || 'My Banger Pack',
    author: author.trim() || 'Borkk',
    createdAt: Date.now(),
    frankenPatches,
    songs,
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

export function parseBbsPackJson(text: string): BbsPackBundle | null {
  try {
    const parsed = JSON.parse(text) as Partial<BbsPackBundle>;
    if (parsed.format !== 'bbspack' || parsed.version !== 1) return null;
    return {
      format: 'bbspack',
      version: 1,
      name: typeof parsed.name === 'string' ? parsed.name : 'Imported Pack',
      author: typeof parsed.author === 'string' ? parsed.author : 'Community',
      createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now(),
      frankenPatches: Array.isArray(parsed.frankenPatches) ? parsed.frankenPatches : [],
      songs: Array.isArray(parsed.songs) ? parsed.songs : [],
    };
  } catch {
    return null;
  }
}
