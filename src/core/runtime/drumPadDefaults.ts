export type DrumPadKind =
  | 'kick'
  | 'snare'
  | 'hihatClosed'
  | 'hihatOpen'
  | 'tomLow'
  | 'tomHigh'
  | 'crash'
  | 'sub808';

/**
 * Default 1:1 Launchpad Mini [MK3] Programmer Mode bottom-row mapping (row 0, cols 0..7 -> MIDI notes 11..18).
 * Any pad can be re-learned to any physical MIDI controller pad/key via MIDI Learn.
 */
export const DEFAULT_DRUM_PAD_MIDI_MAP: Readonly<Record<DrumPadKind, number>> = {
  kick: 11,
  snare: 12,
  hihatClosed: 13,
  hihatOpen: 14,
  tomLow: 15,
  tomHigh: 16,
  crash: 17,
  sub808: 18,
};
