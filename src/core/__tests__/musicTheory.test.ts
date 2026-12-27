import { describe, expect, it } from 'vitest';
import { detectChordName, isNoteInScale } from '../audio/musicTheory';

describe('musicTheory — chord detection & scale highlighting', () => {
  it('detects power chords, major/minor triads, and seventh chords accurately', () => {
    expect(detectChordName([])).toBeNull();
    expect(detectChordName([64, 71])).toBe('E5'); // E4 + B4
    expect(detectChordName([57, 64, 69])).toBe('A5'); // A3 + E4 + A4
    expect(detectChordName([60, 64, 67])).toBe('C');
    expect(detectChordName([57, 60, 64])).toBe('Am');
    expect(detectChordName([62, 65, 69, 72])).toBe('Dm7');
  });

  it('highlights notes belonging to selected scales', () => {
    expect(isNoteInScale(60, 'c-major')).toBe(true); // C
    expect(isNoteInScale(61, 'c-major')).toBe(false); // C#
    expect(isNoteInScale(64, 'e-minor')).toBe(true); // E
    expect(isNoteInScale(66, 'e-minor')).toBe(true); // F#
    expect(isNoteInScale(65, 'e-minor')).toBe(false); // F
    expect(isNoteInScale(60, 'none')).toBe(false);
  });
});
