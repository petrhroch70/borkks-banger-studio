import type {
  FingerNumber,
  LearnSong,
  SongChapterId,
  SongCollectionId,
  SongNoteEvent,
  SongSectionLabel,
  SongSectionRange,
} from './types';

const PITCH_MAP: Readonly<Record<string, number>> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

function toMidi(noteName: string): number {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(noteName.trim());
  if (!m) throw new Error(`Invalid note name: ${noteName}`);
  const pitch = PITCH_MAP[m[1]!]!;
  const oct = Number(m[2]);
  return (oct + 1) * 12 + pitch;
}

/**
 * Compact sequential step format:
 * - [noteOrChord, durationBeats, finger?]
 *   where noteOrChord is a note string ('E4'), an array of chord notes (['C4','E4','G4']),
 *   or null for a rest.
 */
type StepItem = readonly [string | readonly string[] | null, number, FingerNumber?];

interface HandcraftedSongSpec {
  id: string;
  title: string;
  composer: string;
  chapter: SongChapterId;
  lessonNumber: number;
  collection: SongCollectionId;
  difficulty: 1 | 2 | 3 | 4 | 5;
  bpm: number;
  keyLabel: string;
  tipKey: string;
  defaultHand: 'right' | 'both';
  recommendedPresetId?: string;
  rightSteps: readonly StepItem[];
  leftSteps?: readonly StepItem[];
}

function buildHandcraftedSong(spec: HandcraftedSongSpec): LearnSong {
  const notes: SongNoteEvent[] = [];
  let seq = 0;

  const compileTrack = (
    steps: readonly StepItem[],
    hand: 'right' | 'left',
    velocity: number
  ): number => {
    let cursor = 0;
    for (const [pitch, dur, finger] of steps) {
      if (pitch !== null) {
        const list = Array.isArray(pitch) ? pitch : [pitch];
        const sec: SongSectionLabel =
          cursor < 8 ? 'intro' : cursor < 24 ? 'verse' : 'chorus';
        for (const p of list) {
          notes.push({
            id: `${spec.id}-${hand[0]}-${++seq}`,
            midi: toMidi(p),
            startBeat: cursor,
            durationBeats: Math.max(0.25, dur * 0.92),
            hand,
            velocity,
            section: sec,
            finger: list.length === 1 ? finger : undefined,
          });
        }
      }
      cursor += dur;
    }
    return cursor;
  };

  const rightTotal = compileTrack(spec.rightSteps, 'right', 0.88);
  const leftTotal = spec.leftSteps ? compileTrack(spec.leftSteps, 'left', 0.72) : 0;
  const totalBeats = Math.max(8, Math.ceil(Math.max(rightTotal, leftTotal) / 4) * 4);

  notes.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  const mid = Math.floor(totalBeats / 2);
  const sections: SongSectionRange[] = [
    { label: 'intro', startBeat: 0, endBeat: Math.min(8, totalBeats) },
    { label: 'verse', startBeat: Math.min(8, totalBeats), endBeat: mid },
    { label: 'chorus', startBeat: mid, endBeat: totalBeats },
  ];

  return {
    id: spec.id,
    title: spec.title,
    composer: spec.composer,
    chapter: spec.chapter,
    lessonNumber: spec.lessonNumber,
    collection: spec.collection,
    difficulty: spec.difficulty,
    bpm: spec.bpm,
    totalBeats,
    recommendedPresetId: spec.recommendedPresetId ?? 'hd-splendid-grand',
    keyLabel: spec.keyLabel,
    tipKey: spec.tipKey,
    defaultHand: spec.defaultHand,
    sections,
    notes,
  };
}

/**
 * 20 authentic, handcrafted famous melodies & self-taught beginner lessons organized into
 * 5 "Music Duolingo" chapters (each with accurate pitches, rhythms, and 1–5 fingerings).
 * 100% legally clean (Public Domain classics, folk/rock standards & iconic chord progressions).
 */
export const STARTER_LEARN_SONGS: readonly LearnSong[] = [
  // =========================================================================
  // CHAPTER 1: FIRST 5 FINGERS (C4–G4 white keys only — ZERO hand shifting!)
  // =========================================================================
  buildHandcraftedSong({
    id: 'ch1-first-3-notes',
    title: 'První 3 tóny (C–D–E)',
    composer: 'Warm-Up Lekce 1',
    chapter: 1,
    lessonNumber: 1,
    collection: 'voxel-haunted',
    difficulty: 1,
    bpm: 84,
    keyLabel: 'C dur',
    tipKey: 'learn.tips.ch1_1',
    defaultHand: 'right',
    rightSteps: [
      ['C4', 1, 1], ['D4', 1, 2], ['E4', 2, 3],
      ['C4', 1, 1], ['D4', 1, 2], ['E4', 2, 3],
      ['E4', 1, 3], ['D4', 1, 2], ['C4', 1, 1], ['D4', 1, 2],
      ['E4', 1, 3], ['E4', 1, 3], ['E4', 2, 3],
      ['D4', 1, 2], ['D4', 1, 2], ['D4', 2, 2],
      ['E4', 1, 3], ['D4', 1, 2], ['C4', 2, 1],
    ],
    leftSteps: [
      ['C3', 4, 5], ['C3', 4, 5], ['C3', 4, 5],
      ['C3', 4, 5], ['G2', 4, 1], ['C3', 4, 5],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch1-ode-to-joy',
    title: 'Óda na radost (Ode to Joy)',
    composer: 'L. van Beethoven',
    chapter: 1,
    lessonNumber: 2,
    collection: 'voxel-haunted',
    difficulty: 1,
    bpm: 96,
    keyLabel: 'C dur',
    tipKey: 'learn.tips.ch1_2',
    defaultHand: 'right',
    rightSteps: [
      // Phrase 1
      ['E4', 1, 3], ['E4', 1, 3], ['F4', 1, 4], ['G4', 1, 5],
      ['G4', 1, 5], ['F4', 1, 4], ['E4', 1, 3], ['D4', 1, 2],
      ['C4', 1, 1], ['C4', 1, 1], ['D4', 1, 2], ['E4', 1, 3],
      ['E4', 1.5, 3], ['D4', 0.5, 2], ['D4', 2, 2],
      // Phrase 2
      ['E4', 1, 3], ['E4', 1, 3], ['F4', 1, 4], ['G4', 1, 5],
      ['G4', 1, 5], ['F4', 1, 4], ['E4', 1, 3], ['D4', 1, 2],
      ['C4', 1, 1], ['C4', 1, 1], ['D4', 1, 2], ['E4', 1, 3],
      ['D4', 1.5, 2], ['C4', 0.5, 1], ['C4', 2, 1],
    ],
    leftSteps: [
      ['C3', 4, 5], ['G3', 4, 1], ['C3', 4, 5], ['G3', 4, 1],
      ['C3', 4, 5], ['G3', 4, 1], ['C3', 2, 5], ['G3', 2, 1], ['C3', 4, 5],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch1-jingle-bells',
    title: 'Rolničky (Jingle Bells)',
    composer: 'J. L. Pierpont',
    chapter: 1,
    lessonNumber: 3,
    collection: 'punk-hype',
    difficulty: 1,
    bpm: 108,
    keyLabel: 'C dur',
    tipKey: 'learn.tips.ch1_3',
    defaultHand: 'right',
    rightSteps: [
      ['E4', 1, 3], ['E4', 1, 3], ['E4', 2, 3],
      ['E4', 1, 3], ['E4', 1, 3], ['E4', 2, 3],
      ['E4', 1, 3], ['G4', 1, 5], ['C4', 1.5, 1], ['D4', 0.5, 2],
      ['E4', 4, 3],
      ['F4', 1, 4], ['F4', 1, 4], ['F4', 1.5, 4], ['F4', 0.5, 4],
      ['F4', 1, 4], ['E4', 1, 3], ['E4', 1, 3], ['E4', 1, 3],
      ['E4', 1, 3], ['D4', 1, 2], ['D4', 1, 2], ['E4', 1, 3],
      ['D4', 2, 2], ['G4', 2, 5],
      ['E4', 1, 3], ['E4', 1, 3], ['E4', 2, 3],
      ['E4', 1, 3], ['G4', 1, 5], ['C4', 1.5, 1], ['D4', 0.5, 2],
      ['C4', 4, 1],
    ],
    leftSteps: [
      ['C3', 4, 5], ['C3', 4, 5], ['C3', 4, 5], ['C3', 4, 5],
      ['F3', 4, 2], ['C3', 4, 5], ['G3', 4, 1], ['G3', 4, 1],
      ['C3', 4, 5], ['G3', 4, 1], ['C3', 4, 5],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch1-when-the-saints',
    title: 'When the Saints Go Marching In',
    composer: 'Traditional Jazz/Pop',
    chapter: 1,
    lessonNumber: 4,
    collection: 'punk-hype',
    difficulty: 1,
    bpm: 112,
    keyLabel: 'C dur',
    tipKey: 'learn.tips.ch1_4',
    defaultHand: 'right',
    rightSteps: [
      [null, 1], ['C4', 1, 1], ['E4', 1, 3], ['F4', 1, 4],
      ['G4', 4, 5],
      [null, 1], ['C4', 1, 1], ['E4', 1, 3], ['F4', 1, 4],
      ['G4', 4, 5],
      [null, 1], ['C4', 1, 1], ['E4', 1, 3], ['F4', 1, 4],
      ['G4', 2, 5], ['E4', 2, 3],
      ['C4', 2, 1], ['E4', 2, 3],
      ['D4', 4, 2],
      [null, 1], ['E4', 1, 3], ['E4', 1, 3], ['D4', 1, 2],
      ['C4', 3, 1], ['C4', 1, 1],
      ['E4', 2, 3], ['G4', 2, 5],
      ['G4', 1, 5], ['F4', 3, 4],
      [null, 1], ['E4', 1, 3], ['F4', 1, 4], ['G4', 1, 5],
      ['E4', 2, 3], ['C4', 2, 1],
      ['D4', 2, 2], ['C4', 2, 1],
    ],
    leftSteps: [
      [null, 4], ['C3', 4, 5], ['C3', 4, 5], ['C3', 4, 5],
      ['C3', 4, 5], ['C3', 4, 5], ['C3', 4, 5], ['G3', 4, 1],
      ['G3', 4, 1], ['C3', 4, 5], ['C3', 4, 5], ['F3', 4, 2],
      ['F3', 4, 2], ['C3', 4, 5], ['G3', 2, 1], ['C3', 2, 5],
    ],
  }),

  // =========================================================================
  // CHAPTER 2: ICONIC FILM, SERIES & GAME MELODIES
  // =========================================================================
  buildHandcraftedSong({
    id: 'ch2-tetris-korobeiniki',
    title: 'Tetris Theme (Korobeiniki)',
    composer: 'Nikolai Nekrasov (1861)',
    chapter: 2,
    lessonNumber: 5,
    collection: 'pixel-boss',
    difficulty: 2,
    bpm: 116,
    keyLabel: 'A moll',
    tipKey: 'learn.tips.ch2_5',
    defaultHand: 'right',
    rightSteps: [
      ['E5', 1, 5], ['B4', 0.5, 2], ['C5', 0.5, 3], ['D5', 1, 4], ['C5', 0.5, 3], ['B4', 0.5, 2],
      ['A4', 1, 1], ['A4', 0.5, 1], ['C5', 0.5, 3], ['E5', 1, 5], ['D5', 0.5, 4], ['C5', 0.5, 3],
      ['B4', 1.5, 2], ['C5', 0.5, 3], ['D5', 1, 4], ['E5', 1, 5],
      ['C5', 1, 3], ['A4', 1, 1], ['A4', 2, 1],
      [null, 0.5], ['D5', 1, 4], ['F5', 0.5, 5], ['A5', 1, 5], ['G5', 0.5, 4], ['F5', 0.5, 3],
      ['E5', 1.5, 3], ['C5', 0.5, 1], ['E5', 1, 3], ['D5', 0.5, 2], ['C5', 0.5, 1],
      ['B4', 1, 2], ['B4', 0.5, 2], ['C5', 0.5, 3], ['D5', 1, 4], ['E5', 1, 5],
      ['C5', 1, 3], ['A4', 1, 1], ['A4', 2, 1],
    ],
    leftSteps: [
      ['E3', 2, 5], ['E3', 2, 5], ['A3', 2, 2], ['A3', 2, 2],
      ['E3', 2, 5], ['E3', 2, 5], ['A3', 2, 2], ['A3', 2, 2],
      ['D3', 2, 5], ['D3', 2, 5], ['C3', 2, 5], ['C3', 2, 5],
      ['E3', 2, 5], ['E3', 2, 5], ['A3', 2, 2], ['A3', 2, 2],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch2-bella-ciao',
    title: 'Bella Ciao (Papírový dům)',
    composer: 'Traditional Italian',
    chapter: 2,
    lessonNumber: 6,
    collection: 'punk-hype',
    difficulty: 2,
    bpm: 112,
    keyLabel: 'A moll',
    tipKey: 'learn.tips.ch2_6',
    defaultHand: 'right',
    rightSteps: [
      ['E4', 0.5, 1], ['A4', 0.5, 2], ['B4', 0.5, 3], ['C5', 0.5, 4], ['A4', 2, 2],
      ['E4', 0.5, 1], ['A4', 0.5, 2], ['B4', 0.5, 3], ['C5', 0.5, 4], ['A4', 2, 2],
      ['E4', 0.5, 1], ['A4', 0.5, 2], ['B4', 0.5, 3], ['C5', 1, 4], ['B4', 0.5, 3], ['A4', 0.5, 2], ['C5', 0.5, 4],
      ['B4', 0.5, 3], ['A4', 0.5, 2], ['E5', 1, 5], ['E5', 1, 5], ['E5', 1, 5],
      ['D5', 0.5, 4], ['E5', 0.5, 5], ['F5', 0.5, 5], ['F5', 2.5, 5],
      ['F5', 0.5, 5], ['E5', 0.5, 4], ['D5', 0.5, 3], ['F5', 0.5, 5], ['E5', 2, 4],
      ['E5', 0.5, 5], ['D5', 0.5, 4], ['C5', 0.5, 3], ['B4', 1, 2], ['E5', 1, 5], ['B4', 0.5, 2],
      ['C5', 1, 3], ['A4', 3, 1],
    ],
    leftSteps: [
      ['A2', 2, 5], ['E3', 2, 1], ['A2', 2, 5], ['E3', 2, 1],
      ['A2', 2, 5], ['E3', 2, 1], ['A2', 2, 5], ['A2', 2, 5],
      ['D3', 2, 4], ['A3', 2, 1], ['A2', 2, 5], ['E3', 2, 1],
      ['E3', 2, 1], ['E3', 2, 1], ['A2', 4, 5],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch2-mountain-king',
    title: 'Ve sluji krále hor (Mountain King)',
    composer: 'Edvard Grieg',
    chapter: 2,
    lessonNumber: 7,
    collection: 'classic-metal',
    difficulty: 2,
    bpm: 108,
    keyLabel: 'A moll',
    tipKey: 'learn.tips.ch2_7',
    defaultHand: 'right',
    rightSteps: [
      // Famous creeping chromatic motif (transposed to easy A minor!)
      ['A3', 0.5, 1], ['B3', 0.5, 2], ['C4', 0.5, 3], ['D4', 0.5, 4], ['E4', 0.5, 5], ['C4', 0.5, 3], ['E4', 1, 5],
      ['D#4', 0.5, 4], ['B3', 0.5, 2], ['D#4', 1, 4], ['D4', 0.5, 4], ['Bb3', 0.5, 2], ['D4', 1, 4],
      ['A3', 0.5, 1], ['B3', 0.5, 2], ['C4', 0.5, 3], ['D4', 0.5, 4], ['E4', 0.5, 5], ['C4', 0.5, 3], ['E4', 0.5, 5], ['A4', 0.5, 5],
      ['G4', 0.5, 4], ['E4', 0.5, 2], ['C4', 0.5, 1], ['E4', 0.5, 2], ['G4', 2, 4],
      // Repeat one octave higher with excitement
      ['A4', 0.5, 1], ['B4', 0.5, 2], ['C5', 0.5, 3], ['D5', 0.5, 4], ['E5', 0.5, 5], ['C5', 0.5, 3], ['E5', 1, 5],
      ['D#5', 0.5, 4], ['B4', 0.5, 2], ['D#5', 1, 4], ['D5', 0.5, 4], ['Bb4', 0.5, 2], ['D5', 1, 4],
      ['A4', 0.5, 1], ['B4', 0.5, 2], ['C5', 0.5, 3], ['D5', 0.5, 4], ['E5', 0.5, 5], ['C5', 0.5, 3], ['E5', 0.5, 5], ['A5', 0.5, 5],
      ['G5', 0.5, 4], ['E5', 0.5, 2], ['C5', 0.5, 1], ['E5', 0.5, 2], ['A4', 2, 1],
    ],
    leftSteps: [
      ['A2', 1, 5], ['E3', 1, 1], ['A2', 1, 5], ['E3', 1, 1],
      ['E2', 2, 5], ['G2', 2, 3],
      ['A2', 1, 5], ['E3', 1, 1], ['A2', 1, 5], ['E3', 1, 1],
      ['C3', 2, 3], ['G2', 2, 5],
      ['A2', 1, 5], ['E3', 1, 1], ['A2', 1, 5], ['E3', 1, 1],
      ['E2', 2, 5], ['G2', 2, 3],
      ['A2', 1, 5], ['E3', 1, 1], ['C3', 2, 3], ['A2', 4, 5],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch2-gymnopedie',
    title: 'Gymnopédie No. 1 (Filmové piano)',
    composer: 'Erik Satie',
    chapter: 2,
    lessonNumber: 8,
    collection: 'voxel-haunted',
    difficulty: 2,
    bpm: 78,
    keyLabel: 'D dur / C dur',
    tipKey: 'learn.tips.ch2_8',
    defaultHand: 'right',
    rightSteps: [
      // Transposed gently to C major (all white keys!) so any beginner plays Satie in 2 minutes
      [null, 3], [null, 3],
      [null, 1], ['E5', 1, 4], ['G5', 1, 5],
      ['F5', 1, 4], ['E5', 1, 3], ['B4', 1, 1],
      ['A4', 1, 1], ['B4', 1, 2], ['C5', 1, 3],
      ['G4', 3, 1],
      ['E4', 3, 1],
      [null, 1], ['E5', 1, 4], ['G5', 1, 5],
      ['F5', 1, 4], ['E5', 1, 3], ['B4', 1, 1],
      ['A4', 1, 1], ['B4', 1, 2], ['C5', 1, 3],
      ['G4', 3, 1],
      ['C5', 3, 3],
    ],
    leftSteps: [
      ['F2', 1, 5], [['A3', 'C4', 'E4'], 2],
      ['C3', 1, 5], [['G3', 'B3', 'E4'], 2],
      ['F2', 1, 5], [['A3', 'C4', 'E4'], 2],
      ['C3', 1, 5], [['G3', 'B3', 'E4'], 2],
      ['F2', 1, 5], [['A3', 'C4', 'E4'], 2],
      ['C3', 1, 5], [['G3', 'B3', 'E4'], 2],
      ['F2', 1, 5], [['A3', 'C4', 'E4'], 2],
      ['C3', 1, 5], [['G3', 'B3', 'E4'], 2],
      ['F2', 1, 5], [['A3', 'C4', 'E4'], 2],
      ['C3', 1, 5], [['G3', 'B3', 'E4'], 2],
      ['F2', 1, 5], [['A3', 'C4', 'E4'], 2],
      ['C3', 1, 5], [['G3', 'B3', 'E4'], 2],
    ],
  }),

  // =========================================================================
  // CHAPTER 3: POP & ROCK SECRETS (4-Chord Hits & Iconic Riff Patterns)
  // =========================================================================
  buildHandcraftedSong({
    id: 'ch3-four-chord-pop',
    title: '4 magické popové akordy (C–G–Am–F)',
    composer: 'Pop / Rock Masterclass',
    chapter: 3,
    lessonNumber: 9,
    collection: 'punk-hype',
    difficulty: 2,
    bpm: 94,
    keyLabel: 'C dur',
    tipKey: 'learn.tips.ch3_9',
    defaultHand: 'both',
    rightSteps: [
      // Catchy anthem pop melody over I - V - vi - IV (basis of Let It Be, Someone Like You, etc.)
      ['E4', 1, 3], ['G4', 1, 5], ['G4', 1, 5], ['E4', 1, 3],
      ['D4', 1, 2], ['G4', 1, 5], ['G4', 1, 5], ['D4', 1, 2],
      ['E4', 1, 3], ['A4', 1, 5], ['G4', 1, 4], ['E4', 1, 3],
      ['F4', 1, 4], ['E4', 1, 3], ['D4', 1, 2], ['C4', 1, 1],
      // Chorus lift
      ['G4', 1.5, 4], ['A4', 0.5, 5], ['G4', 1, 4], ['E4', 1, 2],
      ['G4', 1.5, 4], ['A4', 0.5, 5], ['G4', 1, 4], ['D4', 1, 1],
      ['A4', 1.5, 5], ['G4', 0.5, 4], ['E4', 1, 2], ['C4', 1, 1],
      ['F4', 1, 3], ['G4', 1, 4], ['E4', 2, 2],
    ],
    leftSteps: [
      ['C3', 2, 5], ['C3', 2, 5], ['G2', 2, 5], ['G2', 2, 5],
      ['A2', 2, 4], ['A2', 2, 4], ['F2', 2, 5], ['F2', 2, 5],
      [['C3', 'G3'], 4], [['G2', 'D3'], 4],
      [['A2', 'E3'], 4], [['F2', 'C3'], 4],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch3-canon-in-c',
    title: 'Pachelbelův Kánon v C dur',
    composer: 'Johann Pachelbel',
    chapter: 3,
    lessonNumber: 10,
    collection: 'voxel-haunted',
    difficulty: 2,
    bpm: 88,
    keyLabel: 'C dur',
    tipKey: 'learn.tips.ch3_10',
    defaultHand: 'both',
    rightSteps: [
      ['E5', 2, 5], ['D5', 2, 4], ['C5', 2, 3], ['B4', 2, 2],
      ['A4', 2, 1], ['G4', 2, 1], ['A4', 2, 2], ['B4', 2, 3],
      // Classic gentle eighth-note variation
      ['E5', 1, 5], ['C5', 1, 3], ['D5', 1, 4], ['B4', 1, 2],
      ['C5', 1, 3], ['A4', 1, 1], ['B4', 1, 2], ['G4', 1, 1],
      ['A4', 1, 2], ['F4', 1, 1], ['G4', 1, 2], ['E4', 1, 1],
      ['F4', 1, 2], ['A4', 1, 4], ['G4', 1, 3], ['B4', 1, 5],
      ['C5', 4, 5],
    ],
    leftSteps: [
      ['C3', 2, 3], ['G2', 2, 5], ['A2', 2, 4], ['E2', 2, 5],
      ['F2', 2, 5], ['C3', 2, 2], ['F2', 2, 5], ['G2', 2, 4],
      ['C3', 2, 3], ['G2', 2, 5], ['A2', 2, 4], ['E2', 2, 5],
      ['F2', 2, 5], ['C3', 2, 2], ['F2', 2, 5], ['G2', 2, 4],
      ['C3', 4, 3],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch3-house-rising-sun',
    title: 'House of the Rising Sun',
    composer: 'Traditional Folk / Rock',
    chapter: 3,
    lessonNumber: 11,
    collection: 'numetal-grunge',
    difficulty: 3,
    bpm: 102,
    keyLabel: 'A moll (6/8)',
    tipKey: 'learn.tips.ch3_11',
    defaultHand: 'both',
    rightSteps: [
      // Iconic broken-chord arpeggio intro (Am - C - D - F - Am - E - Am)
      ['A4', 0.5, 1], ['C5', 0.5, 2], ['E5', 0.5, 4], ['A5', 0.5, 5], ['E5', 0.5, 4], ['C5', 0.5, 2],
      ['G4', 0.5, 1], ['C5', 0.5, 2], ['E5', 0.5, 4], ['G5', 0.5, 5], ['E5', 0.5, 4], ['C5', 0.5, 2],
      ['A4', 0.5, 1], ['D5', 0.5, 2], ['F#5', 0.5, 4], ['A5', 0.5, 5], ['F#5', 0.5, 4], ['D5', 0.5, 2],
      ['A4', 0.5, 1], ['C5', 0.5, 2], ['F5', 0.5, 4], ['A5', 0.5, 5], ['F5', 0.5, 4], ['C5', 0.5, 2],
      ['A4', 0.5, 1], ['C5', 0.5, 2], ['E5', 0.5, 4], ['A5', 0.5, 5], ['E5', 0.5, 4], ['C5', 0.5, 2],
      ['G#4', 0.5, 1], ['B4', 0.5, 2], ['E5', 0.5, 4], ['G#5', 0.5, 5], ['E5', 0.5, 4], ['B4', 0.5, 2],
      ['A4', 0.5, 1], ['C5', 0.5, 2], ['E5', 0.5, 4], ['A5', 1.5, 5],
    ],
    leftSteps: [
      ['A2', 3, 5], ['C3', 3, 3], ['D3', 3, 2], ['F2', 3, 5],
      ['A2', 3, 4], ['E2', 3, 5], ['A2', 3, 4],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch3-rock-power-chords',
    title: 'Rock & Metal Power Chordy (E5–G5–A5)',
    composer: 'Rock / Metal Riff Lab',
    chapter: 3,
    lessonNumber: 12,
    collection: 'classic-metal',
    difficulty: 3,
    bpm: 118,
    keyLabel: 'E moll',
    tipKey: 'learn.tips.ch3_12',
    defaultHand: 'both',
    recommendedPresetId: 'hd-overdrive-guitar',
    rightSteps: [
      // Classic rock stadium power-chord anthem riff
      ['E4', 1, 1], ['G4', 1, 2], ['A4', 1.5, 3], ['E4', 0.5, 1],
      ['G4', 1, 2], ['B4', 0.5, 4], ['A4', 2.5, 3],
      ['E4', 1, 1], ['G4', 1, 2], ['A4', 1.5, 3], ['G4', 0.5, 2],
      ['E4', 4, 1],
      // Double-stop power chords in right hand
      [['E4', 'B4'], 1], [['E4', 'B4'], 1], [['G4', 'D5'], 1], [['A4', 'E5'], 1],
      [['G4', 'D5'], 1], [['A4', 'E5'], 1], [['B4', 'F#5'], 2],
      [['E4', 'B4'], 1], [['G4', 'D5'], 1], [['A4', 'E5'], 1], [['G4', 'D5'], 1],
      [['E4', 'B4'], 4],
    ],
    leftSteps: [
      ['E2', 2, 5], ['G2', 2, 3], ['A2', 2, 2], ['A2', 2, 2],
      ['E2', 2, 5], ['G2', 2, 3], ['E2', 4, 5],
      [['E2', 'B2'], 2], [['G2', 'D3'], 2], [['A2', 'E3'], 2], [['B2', 'F#3'], 2],
      [['E2', 'B2'], 2], [['G2', 'D3'], 2], [['E2', 'B2'], 4],
    ],
  }),

  // =========================================================================
  // CHAPTER 4: LEGENDARY PIANO HITS (Both Hands Step-by-Step)
  // =========================================================================
  buildHandcraftedSong({
    id: 'ch4-fur-elise',
    title: 'Pro Elišku (Für Elise)',
    composer: 'L. van Beethoven',
    chapter: 4,
    lessonNumber: 13,
    collection: 'voxel-haunted',
    difficulty: 3,
    bpm: 96,
    keyLabel: 'A moll',
    tipKey: 'learn.tips.ch4_13',
    defaultHand: 'right',
    rightSteps: [
      ['E5', 0.5, 5], ['D#5', 0.5, 4], ['E5', 0.5, 5], ['D#5', 0.5, 4], ['E5', 0.5, 5], ['B4', 0.5, 2], ['D5', 0.5, 4], ['C5', 0.5, 3],
      ['A4', 1.5, 1], ['C4', 0.5, 1], ['E4', 0.5, 2], ['A4', 0.5, 4],
      ['B4', 1.5, 5], ['E4', 0.5, 1], ['G#4', 0.5, 2], ['B4', 0.5, 4],
      ['C5', 1.5, 5], ['E4', 0.5, 1], ['E5', 0.5, 5], ['D#5', 0.5, 4],
      ['E5', 0.5, 5], ['D#5', 0.5, 4], ['E5', 0.5, 5], ['B4', 0.5, 2], ['D5', 0.5, 4], ['C5', 0.5, 3],
      ['A4', 1.5, 1], ['C4', 0.5, 1], ['E4', 0.5, 2], ['A4', 0.5, 4],
      ['B4', 1.5, 5], ['E4', 0.5, 1], ['C5', 0.5, 4], ['B4', 0.5, 3],
      ['A4', 2, 2],
    ],
    leftSteps: [
      [null, 4],
      ['A2', 0.5, 5], ['E3', 0.5, 2], ['A3', 2, 1],
      ['E2', 0.5, 5], ['E3', 0.5, 2], ['G#3', 2, 1],
      ['A2', 0.5, 5], ['E3', 0.5, 2], ['A3', 2, 1],
      [null, 3],
      ['A2', 0.5, 5], ['E3', 0.5, 2], ['A3', 2, 1],
      ['E2', 0.5, 5], ['E3', 0.5, 2], ['G#3', 2, 1],
      ['A2', 2, 5],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch4-moonlight-sonata',
    title: 'Měsíční sonáta (Moonlight Sonata)',
    composer: 'L. van Beethoven',
    chapter: 4,
    lessonNumber: 14,
    collection: 'voxel-haunted',
    difficulty: 3,
    bpm: 72,
    keyLabel: 'A moll (snadná)',
    tipKey: 'learn.tips.ch4_14',
    defaultHand: 'both',
    rightSteps: [
      // Hypnotic triplet-feel broken chords transposed cleanly to A minor (no 4 sharps!)
      ['E4', 0.5, 1], ['A4', 0.5, 3], ['C5', 0.5, 5], ['E4', 0.5, 1], ['A4', 0.5, 3], ['C5', 0.5, 5], ['E4', 0.5, 1], ['A4', 0.5, 3],
      ['E4', 0.5, 1], ['A4', 0.5, 3], ['C5', 0.5, 5], ['E4', 0.5, 1], ['A4', 0.5, 3], ['C5', 0.5, 5], ['E4', 0.5, 1], ['A4', 0.5, 3],
      ['F4', 0.5, 1], ['A4', 0.5, 3], ['C5', 0.5, 5], ['F4', 0.5, 1], ['A4', 0.5, 3], ['D5', 0.5, 5], ['F4', 0.5, 1], ['A4', 0.5, 3],
      ['E4', 0.5, 1], ['G#4', 0.5, 2], ['B4', 0.5, 4], ['E4', 0.5, 1], ['A4', 0.5, 3], ['C5', 0.5, 5], ['E4', 0.5, 1], ['A4', 0.5, 3],
      ['E5', 2, 5], ['E5', 1.5, 5], ['E5', 0.5, 5], ['E5', 2, 5], ['D5', 2, 4],
      ['C5', 2, 3], ['B4', 2, 2], ['A4', 4, 1],
    ],
    leftSteps: [
      ['A2', 4, 5], ['G2', 4, 5], ['F2', 2, 5], ['D2', 2, 5],
      ['E2', 2, 5], ['A2', 2, 4], ['A2', 4, 5], ['G2', 4, 5],
      ['F2', 2, 5], ['E2', 2, 5], ['A2', 4, 5],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch4-swan-lake',
    title: 'Labutí jezero (Swan Lake)',
    composer: 'P. I. Čajkovskij',
    chapter: 4,
    lessonNumber: 15,
    collection: 'voxel-haunted',
    difficulty: 3,
    bpm: 88,
    keyLabel: 'A moll',
    tipKey: 'learn.tips.ch4_15',
    defaultHand: 'both',
    rightSteps: [
      ['E5', 2, 5], ['A4', 0.5, 1], ['B4', 0.5, 2], ['C5', 0.5, 3], ['D5', 0.5, 4],
      ['E5', 1.5, 5], ['C5', 0.5, 3], ['E5', 1.5, 5], ['C5', 0.5, 3],
      ['E5', 1.5, 5], ['A4', 0.5, 1], ['C5', 0.5, 3], ['A4', 0.5, 1], ['F4', 0.5, 1], ['C5', 0.5, 4],
      ['A4', 3, 2], [null, 1],
      ['E5', 2, 5], ['A4', 0.5, 1], ['B4', 0.5, 2], ['C5', 0.5, 3], ['D5', 0.5, 4],
      ['E5', 1.5, 5], ['C5', 0.5, 3], ['G5', 1.5, 5], ['F5', 0.5, 4],
      ['E5', 1.5, 3], ['D5', 0.5, 2], ['C5', 1, 2], ['B4', 1, 1],
      ['A4', 4, 1],
    ],
    leftSteps: [
      ['A2', 2, 5], ['E3', 2, 1], ['A2', 2, 5], ['E3', 2, 1],
      ['F2', 2, 5], ['C3', 2, 1], ['A2', 4, 4],
      ['A2', 2, 5], ['E3', 2, 1], ['C3', 2, 3], ['G2', 2, 5],
      ['D3', 2, 2], ['E2', 2, 5], ['A2', 4, 4],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch4-carol-of-bells',
    title: 'Carol of the Bells (Rock Classic)',
    composer: 'M. Leontovyč',
    chapter: 4,
    lessonNumber: 16,
    collection: 'classic-metal',
    difficulty: 3,
    bpm: 132,
    keyLabel: 'A moll (3/4)',
    tipKey: 'learn.tips.ch4_16',
    defaultHand: 'both',
    rightSteps: [
      // Iconic 4-note ostinato!
      ['C5', 1, 3], ['B4', 0.5, 2], ['C5', 0.5, 3], ['A4', 1, 1],
      ['C5', 1, 3], ['B4', 0.5, 2], ['C5', 0.5, 3], ['A4', 1, 1],
      ['C5', 1, 3], ['B4', 0.5, 2], ['C5', 0.5, 3], ['A4', 1, 1],
      ['C5', 1, 3], ['B4', 0.5, 2], ['C5', 0.5, 3], ['A4', 1, 1],
      // Soaring high climax
      ['E5', 1, 5], ['D5', 0.5, 4], ['E5', 0.5, 5], ['C5', 1, 3],
      ['E5', 1, 5], ['D5', 0.5, 4], ['E5', 0.5, 5], ['C5', 1, 3],
      ['A5', 1, 5], ['A5', 0.5, 5], ['G5', 0.5, 4], ['F5', 1, 3],
      ['E5', 1, 3], ['E5', 0.5, 3], ['D5', 0.5, 2], ['C5', 1, 1],
      ['D5', 1, 3], ['D5', 0.5, 3], ['E5', 0.5, 4], ['D5', 0.5, 3], ['C5', 0.5, 2],
      ['C5', 1, 3], ['B4', 0.5, 2], ['C5', 0.5, 3], ['A4', 1, 1],
    ],
    leftSteps: [
      ['A3', 3, 1], ['G3', 3, 2], ['F3', 3, 3], ['E3', 3, 4],
      ['A3', 3, 1], ['G3', 3, 2], ['F3', 3, 3], ['E3', 3, 4],
      ['D3', 3, 5], ['A2', 3, 5],
    ],
  }),

  // =========================================================================
  // CHAPTER 5: MASTER CHALLENGES
  // =========================================================================
  buildHandcraftedSong({
    id: 'ch5-turkish-march',
    title: 'Turecký pochod (Rondo Alla Turca)',
    composer: 'W. A. Mozart',
    chapter: 5,
    lessonNumber: 17,
    collection: 'pixel-boss',
    difficulty: 4,
    bpm: 112,
    keyLabel: 'A moll',
    tipKey: 'learn.tips.ch5_17',
    defaultHand: 'both',
    rightSteps: [
      ['B4', 0.5, 3], ['A4', 0.5, 2], ['G#4', 0.5, 1], ['A4', 0.5, 2], ['C5', 1, 4], [null, 1],
      ['D5', 0.5, 4], ['C5', 0.5, 3], ['B4', 0.5, 2], ['C5', 0.5, 3], ['E5', 1, 5], [null, 1],
      ['F5', 0.5, 4], ['E5', 0.5, 3], ['D#5', 0.5, 2], ['E5', 0.5, 3],
      ['B5', 0.5, 5], ['A5', 0.5, 4], ['G#5', 0.5, 3], ['A5', 0.5, 4],
      ['B5', 0.5, 5], ['A5', 0.5, 4], ['G#5', 0.5, 3], ['A5', 0.5, 4], ['C6', 2, 5],
      ['A5', 1, 4], ['C6', 1, 5], ['B5', 1, 4], ['A5', 1, 3], ['G5', 1, 2], ['A5', 1, 3], ['E5', 2, 1],
    ],
    leftSteps: [
      [null, 2], ['A2', 1, 5], [['A3', 'C4'], 1],
      [null, 2], ['A2', 1, 5], [['A3', 'C4'], 1],
      [null, 2], ['A2', 1, 5], [['A3', 'C4'], 1],
      ['A2', 1, 5], [['A3', 'C4'], 1], ['A2', 1, 5], [['A3', 'C4'], 1],
      ['F2', 2, 5], ['G2', 2, 4], ['C3', 2, 2], ['E3', 2, 1],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch5-toccata-dm',
    title: 'Toccata v d moll (Gothic Organ)',
    composer: 'J. S. Bach',
    chapter: 5,
    lessonNumber: 18,
    collection: 'classic-metal',
    difficulty: 4,
    bpm: 92,
    keyLabel: 'D moll',
    tipKey: 'learn.tips.ch5_18',
    defaultHand: 'both',
    recommendedPresetId: 'hd-church-organ',
    rightSteps: [
      // Legendary Gothic Toccata opening!
      ['A5', 0.5, 5], ['G5', 0.5, 4], ['A5', 2, 5],
      ['G5', 0.5, 4], ['F5', 0.5, 3], ['E5', 0.5, 2], ['D5', 0.5, 1], ['C#5', 1, 2], ['D5', 2, 3],
      ['A4', 0.5, 5], ['G4', 0.5, 4], ['A4', 2, 5],
      ['G4', 0.5, 4], ['F4', 0.5, 3], ['E4', 0.5, 2], ['D4', 0.5, 1], ['C#4', 1, 2], ['D4', 2, 3],
      // Dramatic diminished climb
      ['C#4', 0.5, 1], ['E4', 0.5, 2], ['G4', 0.5, 3], ['Bb4', 0.5, 4], ['C#5', 1, 5], ['E5', 1, 5],
      [['D4', 'F4', 'A4', 'D5'], 4],
    ],
    leftSteps: [
      ['D2', 3, 5], [null, 5],
      ['D2', 3, 5], [null, 5],
      ['A2', 4, 5], [['D2', 'A2', 'D3'], 4],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch5-greensleeves',
    title: 'Greensleeves (Fantasy Ballad)',
    composer: 'Traditional English',
    chapter: 5,
    lessonNumber: 19,
    collection: 'voxel-haunted',
    difficulty: 4,
    bpm: 94,
    keyLabel: 'A moll (3/4)',
    tipKey: 'learn.tips.ch5_19',
    defaultHand: 'both',
    rightSteps: [
      ['A4', 1, 1], ['C5', 2, 2], ['D5', 1, 3], ['E5', 1.5, 4], ['F5', 0.5, 5], ['E5', 1, 4],
      ['D5', 2, 3], ['B4', 1, 2], ['G4', 1.5, 1], ['A4', 0.5, 2], ['B4', 1, 3],
      ['C5', 2, 4], ['A4', 1, 2], ['A4', 1.5, 2], ['G#4', 0.5, 1], ['A4', 1, 2],
      ['B4', 2, 3], ['G#4', 1, 2], ['E4', 2, 1],
      ['A4', 1, 1], ['C5', 2, 2], ['D5', 1, 3], ['E5', 1.5, 4], ['F5', 0.5, 5], ['E5', 1, 4],
      ['D5', 2, 3], ['B4', 1, 2], ['G4', 1.5, 1], ['A4', 0.5, 2], ['B4', 1, 3],
      ['C5', 1.5, 4], ['B4', 0.5, 3], ['A4', 1, 2], ['G#4', 1.5, 1], ['F#4', 0.5, 1], ['G#4', 1, 2],
      ['A4', 3, 2],
    ],
    leftSteps: [
      [null, 1], ['A2', 3, 5], ['A2', 3, 5], ['G2', 3, 5], ['G2', 3, 5],
      ['F2', 3, 5], ['F2', 3, 5], ['E2', 3, 5], ['E2', 2, 5],
      ['A2', 3, 5], ['A2', 3, 5], ['G2', 3, 5], ['G2', 3, 5],
      ['F2', 3, 5], ['E2', 3, 5], ['A2', 3, 5],
    ],
  }),

  buildHandcraftedSong({
    id: 'ch5-amazing-grace',
    title: 'Amazing Grace (Koncertní finále)',
    composer: 'Traditional',
    chapter: 5,
    lessonNumber: 20,
    collection: 'voxel-haunted',
    difficulty: 4,
    bpm: 86,
    keyLabel: 'C dur (3/4)',
    tipKey: 'learn.tips.ch5_20',
    defaultHand: 'both',
    rightSteps: [
      ['G4', 1, 1], ['C5', 2, 3], ['E5', 0.5, 5], ['C5', 0.5, 3],
      ['E5', 2, 5], ['D5', 1, 4], ['C5', 2, 3], ['A4', 1, 2],
      ['G4', 2, 1], ['G4', 1, 1], ['C5', 2, 3], ['E5', 0.5, 5], ['C5', 0.5, 3],
      ['E5', 2, 5], ['D5', 1, 4], ['G5', 3, 5],
      ['E5', 1, 3], ['G5', 1.5, 5], ['E5', 0.5, 3], ['C5', 1, 2],
      ['E5', 2, 4], ['D5', 1, 3], ['C5', 2, 2], ['A4', 1, 1],
      ['G4', 2, 1], ['G4', 1, 1], ['C5', 2, 3], ['E5', 0.5, 5], ['C5', 0.5, 3],
      ['E5', 2, 5], ['D5', 1, 4], ['C5', 3, 3],
    ],
    leftSteps: [
      [null, 1], [['C3', 'G3'], 3], [['C3', 'G3'], 3], [['F2', 'C3'], 3],
      [['C3', 'G3'], 3], [['C3', 'G3'], 3], [['G2', 'D3'], 3], [['G2', 'D3'], 3],
      [['C3', 'G3'], 3], [['C3', 'G3'], 3], [['F2', 'C3'], 3],
      [['C3', 'G3'], 3], [['G2', 'D3'], 3], [['C3', 'G3'], 3],
    ],
  }),
];
