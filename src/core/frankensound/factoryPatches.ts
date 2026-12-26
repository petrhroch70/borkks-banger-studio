import type { PresetGenreTag } from '../audio/types';
import {
  createBaseFrankenParams,
  type FrankenChassisId,
  type FrankenPatch,
  type FrankenPatchParams,
} from './types';

function makeFactoryPatch(
  id: string,
  name: string,
  chassis: FrankenChassisId,
  genre: PresetGenreTag,
  mutate: (p: FrankenPatchParams) => void
): FrankenPatch {
  const params = createBaseFrankenParams();
  mutate(params);
  return {
    version: 1,
    id,
    name,
    author: 'BBS Lab',
    chassis,
    genre,
    isFactory: true,
    createdAt: 1735200000000,
    params,
  };
}

/**
 * 15 Factory Frankensound patches (3 per chassis) covering Game OST, Metal, Nu-Metal,
 * Grunge, Punk, and Ambient styles.
 */
export const FACTORY_FRANKEN_PATCHES: readonly FrankenPatch[] = [
  // --- MUG-61 (Retro Moog Analog) ---
  makeFactoryPatch('mug-crimson-solo', 'Crimson Ladder Lead', 'mug-61', 'Metal', (p) => {
    p.common.attack = 0.02;
    p.common.decay = 0.35;
    p.common.sustain = 0.82;
    p.common.release = 0.28;
    p.common.filterCutoff = 0.68;
    p.common.filterResonance = 0.42;
    p.common.drive = 0.58;
    p.common.delay = 0.25;
    p.common.reverb = 0.22;
    p.mug61.osc1Wave = 'sawtooth';
    p.mug61.osc2Wave = 'fatsawtooth';
    p.mug61.detune = 0.36;
    p.mug61.subMix = 0.6;
    p.mug61.glide = 0.28;
  }),
  makeFactoryPatch('mug-grunge-sub', 'Seattle Sub Growl', 'mug-61', 'Grunge', (p) => {
    p.common.attack = 0.01;
    p.common.decay = 0.4;
    p.common.sustain = 0.72;
    p.common.release = 0.18;
    p.common.filterCutoff = 0.44;
    p.common.filterResonance = 0.52;
    p.common.drive = 0.72;
    p.common.delay = 0.06;
    p.common.reverb = 0.14;
    p.mug61.osc1Wave = 'square';
    p.mug61.osc2Wave = 'sawtooth';
    p.mug61.detune = 0.48;
    p.mug61.subMix = 0.82;
    p.mug61.glide = 0.08;
  }),
  makeFactoryPatch('mug-dungeon-brass', 'Retro Dungeon Brass', 'mug-61', 'Game OST', (p) => {
    p.common.attack = 0.14;
    p.common.decay = 0.45;
    p.common.sustain = 0.76;
    p.common.release = 0.42;
    p.common.filterCutoff = 0.56;
    p.common.filterResonance = 0.26;
    p.common.drive = 0.24;
    p.common.delay = 0.22;
    p.common.reverb = 0.44;
    p.mug61.osc1Wave = 'fatsawtooth';
    p.mug61.osc2Wave = 'triangle';
    p.mug61.detune = 0.22;
    p.mug61.subMix = 0.4;
    p.mug61.glide = 0.05;
  }),

  // --- POLY-84 (80s Analog & Ambient) ---
  makeFactoryPatch('poly-neon-horizon', 'Neon Horizon Pad', 'poly-84', 'Ambient', (p) => {
    p.common.attack = 0.52;
    p.common.decay = 0.65;
    p.common.sustain = 0.88;
    p.common.release = 0.76;
    p.common.filterCutoff = 0.54;
    p.common.filterResonance = 0.18;
    p.common.drive = 0.08;
    p.common.delay = 0.34;
    p.common.reverb = 0.62;
    p.poly84.waveform = 'fatsawtooth';
    p.poly84.subMix = 0.38;
    p.poly84.chorusDepth = 0.75;
    p.poly84.arpEnabled = false;
  }),
  makeFactoryPatch('poly-cyber-arp', 'Cyberpunk 1984 Arp', 'poly-84', 'Game OST', (p) => {
    p.common.attack = 0.01;
    p.common.decay = 0.24;
    p.common.sustain = 0.36;
    p.common.release = 0.22;
    p.common.filterCutoff = 0.78;
    p.common.filterResonance = 0.38;
    p.common.drive = 0.22;
    p.common.delay = 0.42;
    p.common.reverb = 0.32;
    p.poly84.waveform = 'pulse';
    p.poly84.subMix = 0.28;
    p.poly84.chorusDepth = 0.58;
    p.poly84.arpEnabled = true;
    p.poly84.arpMode = 'upDown';
    p.poly84.arpRate = '16n';
  }),
  makeFactoryPatch('poly-punk-anthem', 'Arena Punk Supersaw', 'poly-84', 'Punk', (p) => {
    p.common.attack = 0.01;
    p.common.decay = 0.28;
    p.common.sustain = 0.86;
    p.common.release = 0.28;
    p.common.filterCutoff = 0.88;
    p.common.filterResonance = 0.16;
    p.common.drive = 0.36;
    p.common.delay = 0.18;
    p.common.reverb = 0.26;
    p.poly84.waveform = 'fatsawtooth';
    p.poly84.subMix = 0.42;
    p.poly84.chorusDepth = 0.68;
    p.poly84.arpEnabled = false;
  }),

  // --- IRON-FX (Industrial / Nu-Metal / FNaF Glitch) ---
  makeFactoryPatch('iron-animatronic', 'Animatronic Static', 'iron-fx', 'Game OST', (p) => {
    p.common.attack = 0.01;
    p.common.decay = 0.42;
    p.common.sustain = 0.45;
    p.common.release = 0.48;
    p.common.filterCutoff = 0.64;
    p.common.filterResonance = 0.45;
    p.common.drive = 0.68;
    p.common.delay = 0.32;
    p.common.reverb = 0.45;
    p.ironFx.harmonicity = 0.66;
    p.ironFx.modIndex = 0.72;
    p.ironFx.bitcrushBits = 0.58;
    p.ironFx.ringMix = 0.44;
    p.ironFx.combResonance = 0.52;
    p.ironFx.noiseLevel = 0.28;
  }),
  makeFactoryPatch('iron-numetal-shred', 'Nu-Metal Scrap Saw', 'iron-fx', 'Nu-Metal', (p) => {
    p.common.attack = 0.008;
    p.common.decay = 0.28;
    p.common.sustain = 0.74;
    p.common.release = 0.18;
    p.common.filterCutoff = 0.72;
    p.common.filterResonance = 0.34;
    p.common.drive = 0.85;
    p.common.delay = 0.12;
    p.common.reverb = 0.18;
    p.ironFx.harmonicity = 0.24;
    p.ironFx.modIndex = 0.56;
    p.ironFx.bitcrushBits = 0.32;
    p.ironFx.ringMix = 0.18;
    p.ironFx.combResonance = 0.42;
    p.ironFx.noiseLevel = 0.16;
  }),
  makeFactoryPatch('iron-rust-bell', 'Industrial Rust Forge', 'iron-fx', 'Metal', (p) => {
    p.common.attack = 0.005;
    p.common.decay = 0.68;
    p.common.sustain = 0.24;
    p.common.release = 0.62;
    p.common.filterCutoff = 0.76;
    p.common.filterResonance = 0.58;
    p.common.drive = 0.52;
    p.common.delay = 0.38;
    p.common.reverb = 0.55;
    p.ironFx.harmonicity = 0.82;
    p.ironFx.modIndex = 0.64;
    p.ironFx.bitcrushBits = 0.42;
    p.ironFx.ringMix = 0.52;
    p.ironFx.combResonance = 0.68;
    p.ironFx.noiseLevel = 0.1;
  }),

  // --- CHIP-8 (Retro Arcade / Undertale & Deltarune) ---
  makeFactoryPatch('chip-boss-heart', 'Determination 8-Bit', 'chip-8', 'Game OST', (p) => {
    p.common.attack = 0.004;
    p.common.decay = 0.18;
    p.common.sustain = 0.72;
    p.common.release = 0.12;
    p.common.filterCutoff = 0.92;
    p.common.filterResonance = 0.12;
    p.common.drive = 0.28;
    p.common.delay = 0.2;
    p.common.reverb = 0.16;
    p.chip8.pulseWidth = 0.25;
    p.chip8.triBassMix = 0.52;
    p.chip8.noiseChannel = 0.15;
    p.chip8.chipArpChord = 'minor';
    p.chip8.chipArpSpeed = 0.74;
  }),
  makeFactoryPatch('chip-punk-arcade', 'Arcade Skate Punk', 'chip-8', 'Punk', (p) => {
    p.common.attack = 0.004;
    p.common.decay = 0.16;
    p.common.sustain = 0.66;
    p.common.release = 0.1;
    p.common.filterCutoff = 0.88;
    p.common.filterResonance = 0.18;
    p.common.drive = 0.48;
    p.common.delay = 0.12;
    p.common.reverb = 0.12;
    p.chip8.pulseWidth = 0.5;
    p.chip8.triBassMix = 0.65;
    p.chip8.noiseChannel = 0.28;
    p.chip8.chipArpChord = 'power';
    p.chip8.chipArpSpeed = 0.82;
  }),
  makeFactoryPatch('chip-pixel-lullaby', 'Pixel Overworld Lead', 'chip-8', 'Ambient', (p) => {
    p.common.attack = 0.02;
    p.common.decay = 0.32;
    p.common.sustain = 0.58;
    p.common.release = 0.36;
    p.common.filterCutoff = 0.72;
    p.common.filterResonance = 0.15;
    p.common.drive = 0.06;
    p.common.delay = 0.36;
    p.common.reverb = 0.42;
    p.chip8.pulseWidth = 0.15;
    p.chip8.triBassMix = 0.4;
    p.chip8.noiseChannel = 0.04;
    p.chip8.chipArpChord = 'off';
    p.chip8.chipArpSpeed = 0.5;
  }),

  // --- STITCH (Hybrid Frankensound) ---
  makeFactoryPatch('stitch-haunted-fuzz', 'Haunted Box + Fuzz', 'stitch', 'Nu-Metal', (p) => {
    p.common.attack = 0.008;
    p.common.decay = 0.55;
    p.common.sustain = 0.45;
    p.common.release = 0.55;
    p.common.filterCutoff = 0.66;
    p.common.filterResonance = 0.32;
    p.common.drive = 0.62;
    p.common.delay = 0.28;
    p.common.reverb = 0.44;
    p.stitch.layerASource = 'haunted-music-box';
    p.stitch.layerBType = 'fuzz-saw';
    p.stitch.abMix = 0.5;
    p.stitch.lfoRate = 0.34;
    p.stitch.lfoDepth = 0.35;
    p.stitch.lfoTarget = 'filter';
  }),
  makeFactoryPatch('stitch-voxel-drift', 'Voxel Piano + FM Shimmer', 'stitch', 'Ambient', (p) => {
    p.common.attack = 0.05;
    p.common.decay = 0.68;
    p.common.sustain = 0.52;
    p.common.release = 0.78;
    p.common.filterCutoff = 0.62;
    p.common.filterResonance = 0.2;
    p.common.drive = 0.1;
    p.common.delay = 0.38;
    p.common.reverb = 0.66;
    p.stitch.layerASource = 'voxel-felt-piano';
    p.stitch.layerBType = 'fm';
    p.stitch.abMix = 0.42;
    p.stitch.lfoRate = 0.22;
    p.stitch.lfoDepth = 0.26;
    p.stitch.lfoTarget = 'amp';
  }),
  makeFactoryPatch('stitch-organ-boss', 'Organ + Chiptune Reactor', 'stitch', 'Metal', (p) => {
    p.common.attack = 0.01;
    p.common.decay = 0.26;
    p.common.sustain = 0.84;
    p.common.release = 0.26;
    p.common.filterCutoff = 0.8;
    p.common.filterResonance = 0.36;
    p.common.drive = 0.54;
    p.common.delay = 0.2;
    p.common.reverb = 0.28;
    p.stitch.layerASource = 'rock-organ';
    p.stitch.layerBType = 'pwm-square';
    p.stitch.abMix = 0.54;
    p.stitch.lfoRate = 0.56;
    p.stitch.lfoDepth = 0.28;
    p.stitch.lfoTarget = 'pitch';
  }),
];

export function getDefaultPatchForChassis(chassis: FrankenChassisId): FrankenPatch {
  const found = FACTORY_FRANKEN_PATCHES.find((p) => p.chassis === chassis);
  return structuredClone(found ?? FACTORY_FRANKEN_PATCHES[0]!);
}
