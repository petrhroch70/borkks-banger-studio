import type {
  LearnSong,
  SongCollectionId,
  SongNoteEvent,
  SongSectionLabel,
  SongSectionRange,
} from './types';

interface SongBlueprint {
  id: string;
  title: string;
  collection: SongCollectionId;
  difficulty: 1 | 2 | 3 | 4 | 5;
  bpm: number;
  rootMidi: number; // e.g. 64 (E4)
  scale: readonly number[]; // intervals from root
  chordRoots: readonly number[]; // scale degree offsets per 4-beat bar (length 4)
  presetId: string;
  keyLabel: string;
  style: 'boss' | 'ambient' | 'haunted' | 'metal' | 'grunge' | 'punk' | 'classic-cc0';
  seed: number;
}

const MINOR_SCALE = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15] as const;
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16] as const;
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11, 12, 14, 15] as const;
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10, 12, 13, 15] as const;
const PENTATONIC_MINOR = [0, 3, 5, 7, 10, 12, 15, 17] as const;

function scaleNote(root: number, scale: readonly number[], degree: number): number {
  const len = scale.length;
  const wrapped = ((degree % len) + len) % len;
  const octShift = Math.floor(degree / len) * 12;
  return root + (scale[wrapped] ?? 0) + octShift;
}

/**
 * Composes deterministic, musically structured 12-bar (48-beat) songs with distinct
 * Intro, Riff/Verse, Chorus, and Solo sections and separate Left/Right hand parts.
 */
function composeSong(bp: SongBlueprint): LearnSong {
  const notes: SongNoteEvent[] = [];
  let seq = 0;
  const push = (
    midi: number,
    startBeat: number,
    durationBeats: number,
    hand: 'right' | 'left',
    section: SongSectionLabel,
    velocity = 0.84
  ) => {
    notes.push({
      id: `${bp.id}-${++seq}`,
      midi: Math.max(36, Math.min(92, midi)),
      startBeat,
      durationBeats,
      hand,
      velocity,
      section,
    });
  };

  const sections: SongSectionRange[] = [
    { label: 'intro', startBeat: 0, endBeat: 12 },
    { label: bp.style === 'metal' || bp.style === 'grunge' ? 'riff' : 'verse', startBeat: 12, endBeat: 24 },
    { label: 'chorus', startBeat: 24, endBeat: 36 },
    { label: 'solo', startBeat: 36, endBeat: 48 },
  ];

  // Musical motif patterns indexed by seed
  const motifA = [
    [0, 2, 4, 3, 2, 4, 5, 4],
    [0, 0, 4, 3, 2, 1, 2, 0],
    [4, 3, 2, 0, 2, 4, 7, 5],
    [0, 3, 2, 4, 5, 4, 3, 2],
    [0, 4, 7, 5, 4, 2, 3, 0],
  ][bp.seed % 5]!;

  const chorusMotif = [
    [7, 7, 5, 4, 5, 7, 8, 7],
    [4, 5, 7, 4, 5, 4, 2, 0],
    [7, 5, 4, 3, 4, 5, 7, 4],
    [5, 7, 8, 7, 5, 4, 3, 2],
  ][bp.seed % 4]!;

  const totalBars = 12;
  for (let bar = 0; bar < totalBars; bar += 1) {
    const barStart = bar * 4;
    const sec = sections.find((s) => barStart >= s.startBeat && barStart < s.endBeat) ?? sections[0]!;
    const chordDeg = bp.chordRoots[bar % bp.chordRoots.length] ?? 0;
    const bassRoot = scaleNote(bp.rootMidi - 12, bp.scale, chordDeg);
    const fifth = bassRoot + 7;

    // LEFT HAND: Power chords / arpeggio / driving rock bass according to style & difficulty
    if (bp.style === 'ambient' || bp.style === 'haunted') {
      push(bassRoot, barStart, 2, 'left', sec.label, 0.62);
      push(fifth, barStart + 2, 2, 'left', sec.label, 0.58);
      if (bp.difficulty >= 3) {
        push(bassRoot + 12, barStart + 3, 1, 'left', sec.label, 0.55);
      }
    } else if (bp.style === 'metal' || bp.style === 'punk') {
      // Driving power chords (root + 5th)
      const step = bp.difficulty >= 4 ? 1 : 2;
      for (let b = 0; b < 4; b += step) {
        push(bassRoot, barStart + b, step * 0.85, 'left', sec.label, 0.86);
        if (bp.difficulty >= 2) {
          push(fifth, barStart + b, step * 0.85, 'left', sec.label, 0.82);
        }
      }
    } else {
      // Syncopated groove / boss bass
      push(bassRoot, barStart, 1.5, 'left', sec.label, 0.8);
      push(fifth, barStart + 1.5, 1, 'left', sec.label, 0.76);
      push(bassRoot, barStart + 2.5, 1.5, 'left', sec.label, 0.82);
    }

    // RIGHT HAND: Structured melody matching section & difficulty
    const activeMotif = sec.label === 'chorus' ? chorusMotif : motifA;
    if (sec.label === 'intro') {
      // Sparse memorable hook
      const step = bp.difficulty <= 2 ? 2 : 1;
      for (let b = 0; b < 4; b += step) {
        const deg = activeMotif[(bar * 2 + b) % activeMotif.length]! + (chordDeg > 3 ? 1 : 0);
        push(scaleNote(bp.rootMidi, bp.scale, deg), barStart + b, step * 0.9, 'right', sec.label, 0.78);
      }
    } else if (sec.label === 'riff' || sec.label === 'verse') {
      const sub = bp.difficulty >= 3 ? 0.5 : 1;
      for (let b = 0; b < 4; b += sub) {
        if (bp.style === 'grunge' && b === 1.5) continue; // breathing syncopation
        const idx = Math.floor(b / sub);
        const deg = activeMotif[(idx + bar) % activeMotif.length]!;
        push(scaleNote(bp.rootMidi, bp.scale, deg), barStart + b, sub * 0.85, 'right', sec.label, 0.84);
      }
    } else if (sec.label === 'chorus') {
      // Anthemic chorus melody + optional harmony note on higher difficulties
      const step = bp.difficulty >= 4 ? 0.5 : 1;
      for (let b = 0; b < 4; b += step) {
        const idx = Math.floor(b / step);
        const deg = chorusMotif[(idx + bar) % chorusMotif.length]!;
        const topNote = scaleNote(bp.rootMidi, bp.scale, deg);
        push(topNote, barStart + b, step * 0.9, 'right', sec.label, 0.92);
        if (bp.difficulty >= 4 && b % 2 === 0) {
          push(topNote - 5, barStart + b, 1, 'right', sec.label, 0.78);
        }
      }
    } else {
      // Solo / Finale section
      const step = bp.difficulty >= 3 ? 0.5 : 1;
      for (let b = 0; b < 4; b += step) {
        const idx = Math.floor(b / step);
        const deg = ((idx + bp.seed + bar * 2) % 8) + (bar >= 10 ? 2 : 0);
        push(scaleNote(bp.rootMidi, bp.scale, deg), barStart + b, step * 0.82, 'right', sec.label, 0.94);
      }
    }
  }

  return {
    id: bp.id,
    title: bp.title,
    collection: bp.collection,
    difficulty: bp.difficulty,
    bpm: bp.bpm,
    totalBeats: 48,
    recommendedPresetId: bp.presetId,
    keyLabel: bp.keyLabel,
    sections,
    notes: notes.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi),
  };
}

const BLUEPRINTS: readonly SongBlueprint[] = [
  // === 1. Pixel & Boss Battles (10) ===
  { id: 'px-01', title: 'Heart of Determination', collection: 'pixel-boss', difficulty: 1, bpm: 118, rootMidi: 62, scale: MINOR_SCALE, chordRoots: [0, 5, 3, 4], presetId: 'determination-square', keyLabel: 'D min', style: 'boss', seed: 0 },
  { id: 'px-02', title: 'Skeleton Sprint', collection: 'pixel-boss', difficulty: 3, bpm: 136, rootMidi: 62, scale: MINOR_SCALE, chordRoots: [0, 6, 5, 4], presetId: 'boss-battle-lead', keyLabel: 'D min', style: 'boss', seed: 1 },
  { id: 'px-03', title: 'Cyber Queen Gambit', collection: 'pixel-boss', difficulty: 2, bpm: 126, rootMidi: 64, scale: MINOR_SCALE, chordRoots: [0, 3, 5, 4], presetId: 'determination-square', keyLabel: 'E min', style: 'boss', seed: 2 },
  { id: 'px-04', title: 'Final Save Point', collection: 'pixel-boss', difficulty: 1, bpm: 102, rootMidi: 60, scale: MAJOR_SCALE, chordRoots: [0, 4, 5, 3], presetId: 'fm-bell-pluck', keyLabel: 'C maj', style: 'ambient', seed: 3 },
  { id: 'px-05', title: '8-Bit Dungeon Rush', collection: 'pixel-boss', difficulty: 3, bpm: 142, rootMidi: 69, scale: MINOR_SCALE, chordRoots: [0, 5, 6, 4], presetId: 'determination-square', keyLabel: 'A min', style: 'boss', seed: 4 },
  { id: 'px-06', title: 'Neon Knight Duel', collection: 'pixel-boss', difficulty: 4, bpm: 148, rootMidi: 64, scale: HARMONIC_MINOR, chordRoots: [0, 3, 5, 4], presetId: 'boss-battle-lead', keyLabel: 'E h.min', style: 'boss', seed: 5 },
  { id: 'px-07', title: 'Glitch Castle Siege', collection: 'pixel-boss', difficulty: 4, bpm: 152, rootMidi: 67, scale: MINOR_SCALE, chordRoots: [0, 6, 3, 4], presetId: 'glitch-metallic-lead', keyLabel: 'G min', style: 'boss', seed: 6 },
  { id: 'px-08', title: 'Starlight Overworld', collection: 'pixel-boss', difficulty: 2, bpm: 114, rootMidi: 65, scale: MAJOR_SCALE, chordRoots: [0, 3, 4, 0], presetId: 'snes-retro-brass', keyLabel: 'F maj', style: 'boss', seed: 7 },
  { id: 'px-09', title: 'Crimson Soul Arena', collection: 'pixel-boss', difficulty: 5, bpm: 158, rootMidi: 62, scale: HARMONIC_MINOR, chordRoots: [0, 5, 4, 0], presetId: 'boss-battle-lead', keyLabel: 'D h.min', style: 'boss', seed: 8 },
  { id: 'px-10', title: 'Hyper-Pixel Finale', collection: 'pixel-boss', difficulty: 5, bpm: 162, rootMidi: 64, scale: MINOR_SCALE, chordRoots: [0, 5, 6, 4], presetId: 'epic-boss-strings', keyLabel: 'E min', style: 'boss', seed: 9 },

  // === 2. Voxel Ambient & Haunted Keys (7) ===
  { id: 'vx-01', title: 'Sunrise Over Voxels', collection: 'voxel-haunted', difficulty: 1, bpm: 78, rootMidi: 60, scale: MAJOR_SCALE, chordRoots: [0, 5, 3, 4], presetId: 'voxel-felt-piano', keyLabel: 'C maj', style: 'ambient', seed: 10 },
  { id: 'vx-02', title: 'Rainy Blocky Cabin', collection: 'voxel-haunted', difficulty: 1, bpm: 84, rootMidi: 65, scale: MAJOR_SCALE, chordRoots: [0, 4, 5, 3], presetId: 'voxel-felt-piano', keyLabel: 'F maj', style: 'ambient', seed: 11 },
  { id: 'vx-03', title: 'Midnight Music Box', collection: 'voxel-haunted', difficulty: 2, bpm: 92, rootMidi: 69, scale: HARMONIC_MINOR, chordRoots: [0, 3, 5, 4], presetId: 'haunted-music-box', keyLabel: 'A h.min', style: 'haunted', seed: 12 },
  { id: 'vx-04', title: 'Pizzeria Basement', collection: 'voxel-haunted', difficulty: 3, bpm: 108, rootMidi: 62, scale: HARMONIC_MINOR, chordRoots: [0, 5, 4, 0], presetId: 'creepy-toy-piano', keyLabel: 'D h.min', style: 'haunted', seed: 13 },
  { id: 'vx-05', title: 'Static Corridor', collection: 'voxel-haunted', difficulty: 3, bpm: 112, rootMidi: 64, scale: PHRYGIAN, chordRoots: [0, 1, 0, 4], presetId: 'haunted-choir-pad', keyLabel: 'E phr', style: 'haunted', seed: 14 },
  { id: 'vx-06', title: 'Lanterns in the Fog', collection: 'voxel-haunted', difficulty: 2, bpm: 86, rootMidi: 67, scale: MAJOR_SCALE, chordRoots: [0, 5, 3, 4], presetId: 'warm-ambient-pad', keyLabel: 'G maj', style: 'ambient', seed: 15 },
  { id: 'vx-07', title: 'Animatronic Breakdown', collection: 'voxel-haunted', difficulty: 4, bpm: 128, rootMidi: 64, scale: HARMONIC_MINOR, chordRoots: [0, 5, 1, 4], presetId: 'haunted-music-box', keyLabel: 'E h.min', style: 'metal', seed: 16 },

  // === 3. Classic Metal & Hard Rock (10) ===
  { id: 'mt-01', title: 'Iron Gallop', collection: 'classic-metal', difficulty: 2, bpm: 136, rootMidi: 64, scale: MINOR_SCALE, chordRoots: [0, 5, 6, 0], presetId: 'heavy-power-chord', keyLabel: 'E min', style: 'metal', seed: 17 },
  { id: 'mt-02', title: 'Thunder Power Riff', collection: 'classic-metal', difficulty: 1, bpm: 118, rootMidi: 69, scale: PENTATONIC_MINOR, chordRoots: [0, 3, 4, 0], presetId: 'heavy-power-chord', keyLabel: 'A min', style: 'metal', seed: 18 },
  { id: 'mt-03', title: 'Highway Overdrive', collection: 'classic-metal', difficulty: 2, bpm: 132, rootMidi: 64, scale: PENTATONIC_MINOR, chordRoots: [0, 6, 5, 4], presetId: 'rock-organ', keyLabel: 'E min', style: 'metal', seed: 19 },
  { id: 'mt-04', title: 'Black Fortress', collection: 'classic-metal', difficulty: 3, bpm: 126, rootMidi: 62, scale: PHRYGIAN, chordRoots: [0, 1, 6, 0], presetId: 'heavy-power-chord', keyLabel: 'D phr', style: 'metal', seed: 20 },
  { id: 'mt-05', title: 'Valhalla Twin Lead', collection: 'classic-metal', difficulty: 4, bpm: 146, rootMidi: 64, scale: MINOR_SCALE, chordRoots: [0, 5, 3, 4], presetId: 'moog-fat-lead', keyLabel: 'E min', style: 'metal', seed: 21 },
  { id: 'mt-06', title: 'Toccata Metal Edition (CC0)', collection: 'classic-metal', difficulty: 4, bpm: 132, rootMidi: 62, scale: HARMONIC_MINOR, chordRoots: [0, 4, 5, 4], presetId: 'gothic-pipe-organ', keyLabel: 'D h.min', style: 'classic-cc0', seed: 22 },
  { id: 'mt-07', title: 'Moonlight Shred (CC0)', collection: 'classic-metal', difficulty: 3, bpm: 124, rootMidi: 61, scale: HARMONIC_MINOR, chordRoots: [0, 6, 3, 4], presetId: 'grand-piano', keyLabel: 'C# min', style: 'classic-cc0', seed: 23 },
  { id: 'mt-08', title: 'Hall of the Metal King (CC0)', collection: 'classic-metal', difficulty: 2, bpm: 138, rootMidi: 59, scale: MINOR_SCALE, chordRoots: [0, 4, 0, 5], presetId: 'heavy-power-chord', keyLabel: 'B min', style: 'classic-cc0', seed: 24 },
  { id: 'mt-09', title: 'Steel Dragon Solo', collection: 'classic-metal', difficulty: 5, bpm: 156, rootMidi: 64, scale: HARMONIC_MINOR, chordRoots: [0, 5, 6, 4], presetId: 'boss-battle-lead', keyLabel: 'E h.min', style: 'metal', seed: 25 },
  { id: 'mt-10', title: 'Arena Encore', collection: 'classic-metal', difficulty: 3, bpm: 128, rootMidi: 67, scale: MAJOR_SCALE, chordRoots: [0, 4, 5, 3], presetId: 'rock-organ', keyLabel: 'G maj', style: 'metal', seed: 26 },

  // === 4. Nu-Metal & Grunge (10) ===
  { id: 'ng-01', title: 'Drop-D Bounce', collection: 'numetal-grunge', difficulty: 1, bpm: 104, rootMidi: 62, scale: PHRYGIAN, chordRoots: [0, 1, 0, 6], presetId: 'drop-d-numetal-chug', keyLabel: 'D phr', style: 'grunge', seed: 27 },
  { id: 'ng-02', title: 'Seattle Rain Verse', collection: 'numetal-grunge', difficulty: 1, bpm: 112, rootMidi: 69, scale: MINOR_SCALE, chordRoots: [0, 5, 3, 6], presetId: 'clean-indie-grunge', keyLabel: 'A min', style: 'grunge', seed: 28 },
  { id: 'ng-03', title: 'Quiet-Loud Explosion', collection: 'numetal-grunge', difficulty: 2, bpm: 118, rootMidi: 65, scale: MINOR_SCALE, chordRoots: [0, 3, 5, 6], presetId: 'seattle-grunge-fuzz', keyLabel: 'F min', style: 'grunge', seed: 29 },
  { id: 'ng-04', title: 'Industrial Pit', collection: 'numetal-grunge', difficulty: 3, bpm: 110, rootMidi: 64, scale: PHRYGIAN, chordRoots: [0, 1, 3, 1], presetId: 'drop-d-numetal-chug', keyLabel: 'E phr', style: 'grunge', seed: 30 },
  { id: 'ng-05', title: 'Rusty Chains Groove', collection: 'numetal-grunge', difficulty: 2, bpm: 106, rootMidi: 62, scale: MINOR_SCALE, chordRoots: [0, 6, 5, 4], presetId: 'gritty-grunge-bass', keyLabel: 'D min', style: 'grunge', seed: 31 },
  { id: 'ng-06', title: 'Flannel Anthem', collection: 'numetal-grunge', difficulty: 2, bpm: 122, rootMidi: 64, scale: MINOR_SCALE, chordRoots: [0, 3, 6, 5], presetId: 'seattle-grunge-fuzz', keyLabel: 'E min', style: 'grunge', seed: 32 },
  { id: 'ng-07', title: 'Down-Tuned Detonation', collection: 'numetal-grunge', difficulty: 4, bpm: 114, rootMidi: 60, scale: PHRYGIAN, chordRoots: [0, 1, 6, 4], presetId: 'drop-d-numetal-chug', keyLabel: 'C phr', style: 'metal', seed: 33 },
  { id: 'ng-08', title: 'Shadow Distortion', collection: 'numetal-grunge', difficulty: 3, bpm: 108, rootMidi: 67, scale: MINOR_SCALE, chordRoots: [0, 5, 4, 3], presetId: 'dark-industrial-drone', keyLabel: 'G min', style: 'grunge', seed: 34 },
  { id: 'ng-09', title: 'Concrete Basement', collection: 'numetal-grunge', difficulty: 4, bpm: 116, rootMidi: 62, scale: PHRYGIAN, chordRoots: [0, 1, 0, 5], presetId: 'acid-reese-bass', keyLabel: 'D phr', style: 'grunge', seed: 35 },
  { id: 'ng-10', title: 'Static Rage Chorus', collection: 'numetal-grunge', difficulty: 5, bpm: 124, rootMidi: 64, scale: MINOR_SCALE, chordRoots: [0, 5, 1, 4], presetId: 'drop-d-numetal-chug', keyLabel: 'E min', style: 'metal', seed: 36 },

  // === 5. New Punk & Hype Anthems (8) ===
  { id: 'pk-01', title: 'Skatepark 175', collection: 'punk-hype', difficulty: 2, bpm: 168, rootMidi: 64, scale: MAJOR_SCALE, chordRoots: [0, 4, 5, 3], presetId: 'punk-overdrive-lead', keyLabel: 'E maj', style: 'punk', seed: 37 },
  { id: 'pk-02', title: 'Three-Chord Riot', collection: 'punk-hype', difficulty: 1, bpm: 154, rootMidi: 69, scale: MAJOR_SCALE, chordRoots: [0, 3, 4, 0], presetId: 'punk-overdrive-lead', keyLabel: 'A maj', style: 'punk', seed: 38 },
  { id: 'pk-03', title: 'Victory Royale Drop', collection: 'punk-hype', difficulty: 2, bpm: 128, rootMidi: 64, scale: MINOR_SCALE, chordRoots: [0, 5, 6, 4], presetId: 'festival-supersaw', keyLabel: 'E min', style: 'boss', seed: 39 },
  { id: 'pk-04', title: 'Neon Festival Hype', collection: 'punk-hype', difficulty: 3, bpm: 132, rootMidi: 67, scale: MAJOR_SCALE, chordRoots: [0, 4, 5, 3], presetId: 'festival-supersaw', keyLabel: 'G maj', style: 'boss', seed: 40 },
  { id: 'pk-05', title: 'Suburban Blitz', collection: 'punk-hype', difficulty: 3, bpm: 172, rootMidi: 60, scale: MAJOR_SCALE, chordRoots: [0, 4, 5, 3], presetId: 'punk-overdrive-lead', keyLabel: 'C maj', style: 'punk', seed: 41 },
  { id: 'pk-06', title: 'Midnight Pop-Punk', collection: 'punk-hype', difficulty: 2, bpm: 160, rootMidi: 62, scale: MAJOR_SCALE, chordRoots: [0, 4, 5, 3], presetId: '80s-saw-brass', keyLabel: 'D maj', style: 'punk', seed: 42 },
  { id: 'pk-07', title: 'Turbo Crowd Surf', collection: 'punk-hype', difficulty: 4, bpm: 178, rootMidi: 64, scale: MINOR_SCALE, chordRoots: [0, 5, 3, 4], presetId: 'punk-overdrive-lead', keyLabel: 'E min', style: 'punk', seed: 43 },
  { id: 'pk-08', title: 'Boss Lobby Hype', collection: 'punk-hype', difficulty: 5, bpm: 140, rootMidi: 65, scale: MINOR_SCALE, chordRoots: [0, 5, 6, 4], presetId: 'cyberpunk-arp', keyLabel: 'F min', style: 'boss', seed: 44 },
];

export const STARTER_LEARN_SONGS: readonly LearnSong[] = BLUEPRINTS.map(composeSong);
