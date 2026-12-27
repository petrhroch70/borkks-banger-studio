import { describe, expect, it } from 'vitest';
import { STARTER_LEARN_SONGS } from '../../assets/songs/songLibrary';

describe('Music Duolingo Learn Curriculum (20 Handcrafted Famous Melodies)', () => {
  it('provides 20 structured lessons across 5 chapters with valid pitches, timings and 1-5 fingerings', () => {
    expect(STARTER_LEARN_SONGS.length).toBe(20);

    for (let chapter = 1; chapter <= 5; chapter += 1) {
      const chapSongs = STARTER_LEARN_SONGS.filter((s) => s.chapter === chapter);
      expect(chapSongs.length, `Expected 4 lessons in chapter ${chapter}`).toBe(4);
    }

    for (const song of STARTER_LEARN_SONGS) {
      expect(song.notes.length, `Song ${song.id} must have playable notes`).toBeGreaterThanOrEqual(16);
      expect(song.totalBeats).toBeGreaterThanOrEqual(16);
      expect(song.tipKey).toBeTruthy();

      const rightNotes = song.notes.filter((n) => n.hand === 'right');
      expect(rightNotes.length).toBeGreaterThan(10);

      const fingered = rightNotes.filter(
        (n) => n.finger !== undefined && n.finger >= 1 && n.finger <= 5
      );
      expect(fingered.length, `Song ${song.id} must include 1-5 finger numbers`).toBeGreaterThan(5);

      for (const n of song.notes) {
        expect(n.midi).toBeGreaterThanOrEqual(36);
        expect(n.midi).toBeLessThanOrEqual(96);
        expect(n.durationBeats).toBeGreaterThan(0);
      }
    }
  });

  it('starts Chapter 1 lessons strictly in C4-G4 5-finger white-key position for zero-friction beginners', () => {
    const ch1 = STARTER_LEARN_SONGS.filter((s) => s.chapter === 1);
    const whiteCtoG = new Set([60, 62, 64, 65, 67]);
    for (const song of ch1) {
      const rh = song.notes.filter((n) => n.hand === 'right');
      for (const n of rh) {
        expect(
          whiteCtoG.has(n.midi),
          `Chapter 1 song ${song.id} note ${n.midi} should stay inside C4-G4 white keys`
        ).toBe(true);
      }
    }
  });
});
