export type SongCollectionId =
  | 'pixel-boss'
  | 'voxel-haunted'
  | 'classic-metal'
  | 'numetal-grunge'
  | 'punk-hype';

export type SongChapterId = 1 | 2 | 3 | 4 | 5;
export type FingerNumber = 1 | 2 | 3 | 4 | 5;
export type SongSectionLabel = 'intro' | 'riff' | 'verse' | 'chorus' | 'solo';

export interface SongNoteEvent {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  hand: 'right' | 'left';
  velocity: number; // 0..1
  section: SongSectionLabel;
  finger?: FingerNumber;
}

export interface SongSectionRange {
  label: SongSectionLabel;
  startBeat: number;
  endBeat: number;
}

export interface LearnSong {
  id: string;
  title: string;
  composer?: string;
  collection: SongCollectionId;
  chapter?: SongChapterId;
  lessonNumber?: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  bpm: number;
  totalBeats: number;
  recommendedPresetId: string;
  keyLabel: string;
  tipKey?: string;
  defaultHand?: 'right' | 'both';
  sections: SongSectionRange[];
  notes: SongNoteEvent[];
  isImported?: boolean;
}
