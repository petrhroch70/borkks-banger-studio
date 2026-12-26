export type ScaleId = 'none' | 'e-minor' | 'd-minor' | 'a-pentatonic' | 'c-major';

export interface ScaleDefinition {
  id: ScaleId;
  labelKey: string;
  rootPitchClass: number; // 0 = C .. 11 = B
  intervals: readonly number[];
}

export const SCALES: readonly ScaleDefinition[] = [
  { id: 'none', labelKey: 'play.scales.none', rootPitchClass: 0, intervals: [] },
  { id: 'e-minor', labelKey: 'play.scales.eMinor', rootPitchClass: 4, intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'd-minor', labelKey: 'play.scales.dMinor', rootPitchClass: 2, intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'a-pentatonic', labelKey: 'play.scales.aPentatonic', rootPitchClass: 9, intervals: [0, 3, 5, 7, 10] },
  { id: 'c-major', labelKey: 'play.scales.cMajor', rootPitchClass: 0, intervals: [0, 2, 4, 5, 7, 9, 11] },
];

export function isNoteInScale(midiNote: number, scaleId: ScaleId): boolean {
  if (scaleId === 'none') return false;
  const def = SCALES.find((s) => s.id === scaleId);
  if (!def) return false;
  const pitchClass = ((midiNote % 12) + 12) % 12;
  const rel = (pitchClass - def.rootPitchClass + 12) % 12;
  return def.intervals.includes(rel);
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

interface ChordTemplate {
  suffix: string;
  intervals: readonly number[];
}

const CHORD_TEMPLATES: readonly ChordTemplate[] = [
  { suffix: '5', intervals: [0, 7] }, // Power chord
  { suffix: '', intervals: [0, 4, 7] }, // Major
  { suffix: 'm', intervals: [0, 3, 7] }, // Minor
  { suffix: 'dim', intervals: [0, 3, 6] },
  { suffix: 'aug', intervals: [0, 4, 8] },
  { suffix: 'sus2', intervals: [0, 2, 7] },
  { suffix: 'sus4', intervals: [0, 5, 7] },
  { suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { suffix: 'm7', intervals: [0, 3, 7, 10] },
  { suffix: '7', intervals: [0, 4, 7, 10] },
];

/**
 * Lightweight real-time chord & power-chord detector for active MIDI notes.
 */
export function detectChordName(notes: readonly number[]): string | null {
  if (notes.length === 0) return null;
  const uniquePcs = Array.from(new Set(notes.map((n) => ((n % 12) + 12) % 12))).sort((a, b) => a - b);

  if (uniquePcs.length === 1) {
    return NOTE_NAMES[uniquePcs[0]!] ?? null;
  }

  // Try each active pitch class as potential root, preferring lowest bass note first
  const lowestNote = Math.min(...notes);
  const bassPc = ((lowestNote % 12) + 12) % 12;
  const orderedRoots = [bassPc, ...uniquePcs.filter((pc) => pc !== bassPc)];

  for (const root of orderedRoots) {
    const relSet = new Set(uniquePcs.map((pc) => (pc - root + 12) % 12));
    for (const tpl of CHORD_TEMPLATES) {
      if (tpl.intervals.length === relSet.size && tpl.intervals.every((iv) => relSet.has(iv))) {
        return `${NOTE_NAMES[root] ?? 'C'}${tpl.suffix}`;
      }
    }
  }

  // Fallback: detect root+5th power chord even with doubled octaves
  if (uniquePcs.length === 2) {
    const interval = (uniquePcs[1]! - uniquePcs[0]! + 12) % 12;
    if (interval === 7) return `${NOTE_NAMES[uniquePcs[0]!] ?? 'C'}5`;
    if (interval === 5) return `${NOTE_NAMES[uniquePcs[1]!] ?? 'C'}5`;
  }

  return uniquePcs.map((pc) => NOTE_NAMES[pc] ?? 'C').join('-');
}
