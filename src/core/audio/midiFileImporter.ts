import { Midi } from '@tonejs/midi';
import type { LearnSong, SongNoteEvent, SongSectionRange } from '../../assets/songs/types';

export interface ParsedMidiTrackSummary {
  index: number;
  name: string;
  instrument: string;
  noteCount: number;
}

export interface ParsedMidiPreview {
  fileName: string;
  bpm: number;
  tracks: ParsedMidiTrackSummary[];
  rawMidi: Midi;
}

/** Parse a dropped or selected `.mid` ArrayBuffer via `@tonejs/midi`. */
export function parseMidiFilePreview(fileName: string, buffer: ArrayBuffer): ParsedMidiPreview {
  const midi = new Midi(buffer);
  const bpm = Math.round(midi.header.tempos[0]?.bpm ?? 120);
  const tracks: ParsedMidiTrackSummary[] = midi.tracks
    .map((track, index) => ({
      index,
      name: track.name || `Track ${index + 1}`,
      instrument: track.instrument.name || 'Piano',
      noteCount: track.notes.length,
    }))
    .filter((t) => t.noteCount > 0);

  return {
    fileName,
    bpm: Math.max(50, Math.min(220, bpm)),
    tracks,
    rawMidi: midi,
  };
}

/**
 * Convert a parsed `.mid` file into a playable LearnSong with separate Right/Left tracks.
 * If only one track is selected, automatically splits around middle C (MIDI 60).
 */
export function buildLearnSongFromMidi(
  preview: ParsedMidiPreview,
  options: {
    rightTrackIndex: number;
    leftTrackIndex: number | null;
    title?: string;
  }
): LearnSong {
  const { rawMidi, bpm } = preview;
  const beatsPerSec = bpm / 60;
  const notes: SongNoteEvent[] = [];
  let seq = 0;

  const rightTrack = rawMidi.tracks[options.rightTrackIndex];
  const leftTrack =
    options.leftTrackIndex !== null && options.leftTrackIndex !== options.rightTrackIndex
      ? rawMidi.tracks[options.leftTrackIndex]
      : null;

  const maxTime = Math.max(
    rightTrack?.duration ?? 4,
    leftTrack?.duration ?? 4,
    4
  );
  const totalBeats = Math.max(16, Math.ceil(maxTime * beatsPerSec));

  const sectionForBeat = (beat: number): SongNoteEvent['section'] => {
    const ratio = beat / totalBeats;
    if (ratio < 0.2) return 'intro';
    if (ratio < 0.5) return 'verse';
    if (ratio < 0.8) return 'chorus';
    return 'solo';
  };

  if (rightTrack) {
    for (const n of rightTrack.notes) {
      const startBeat = Math.max(0, n.time * beatsPerSec);
      const durationBeats = Math.max(0.25, n.duration * beatsPerSec);
      const hand: 'right' | 'left' = leftTrack ? 'right' : n.midi >= 60 ? 'right' : 'left';
      notes.push({
        id: `mid-r-${++seq}`,
        midi: n.midi,
        startBeat,
        durationBeats,
        hand,
        velocity: Math.max(0.15, Math.min(1, n.velocity)),
        section: sectionForBeat(startBeat),
      });
    }
  }

  if (leftTrack) {
    for (const n of leftTrack.notes) {
      const startBeat = Math.max(0, n.time * beatsPerSec);
      const durationBeats = Math.max(0.25, n.duration * beatsPerSec);
      notes.push({
        id: `mid-l-${++seq}`,
        midi: n.midi,
        startBeat,
        durationBeats,
        hand: 'left',
        velocity: Math.max(0.15, Math.min(1, n.velocity)),
        section: sectionForBeat(startBeat),
      });
    }
  }

  notes.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  // Estimate difficulty 1..5 based on average notes per beat
  const density = notes.length / Math.max(1, totalBeats);
  const difficulty = (
    density < 0.8 ? 1 : density < 1.5 ? 2 : density < 2.4 ? 3 : density < 3.4 ? 4 : 5
  ) as 1 | 2 | 3 | 4 | 5;

  const sections: SongSectionRange[] = [
    { label: 'intro', startBeat: 0, endBeat: totalBeats * 0.2 },
    { label: 'verse', startBeat: totalBeats * 0.2, endBeat: totalBeats * 0.5 },
    { label: 'chorus', startBeat: totalBeats * 0.5, endBeat: totalBeats * 0.8 },
    { label: 'solo', startBeat: totalBeats * 0.8, endBeat: totalBeats },
  ];

  const cleanTitle =
    options.title?.trim() || preview.fileName.replace(/\.mid(i)?$/i, '') || 'Imported MIDI';

  return {
    id: `mid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    title: cleanTitle,
    collection: 'classic-metal',
    difficulty,
    bpm,
    totalBeats,
    recommendedPresetId: 'grand-piano',
    keyLabel: 'MIDI',
    sections,
    notes,
    isImported: true,
  };
}
