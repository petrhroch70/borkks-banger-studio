export type SongCollectionId =
  | 'pixel-boss'
  | 'voxel-haunted'
  | 'classic-metal'
  | 'numetal-grunge'
  | 'punk-hype';

export type SongSectionLabel = 'intro' | 'riff' | 'verse' | 'chorus' | 'solo';

export interface SongNoteEvent {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  hand: 'right' | 'left';
  velocity: number; // 0..1
  section: SongSectionLabel;
}

export interface SongSectionRange {
  label: SongSectionLabel;
  startBeat: number;
  endBeat: number;
}

export interface LearnSong {
  id: string;
  title: string;
  collection: SongCollectionId;
  difficulty: 1 | 2 | 3 | 4 | 5;
  bpm: number;
  totalBeats: number;
  recommendedPresetId: string;
  keyLabel: string;
  sections: SongSectionRange[];
  notes: SongNoteEvent[];
  isImported?: boolean;
}
