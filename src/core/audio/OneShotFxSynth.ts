import * as Tone from 'tone';
import type { OneShotFxKind } from '../../assets/sounds/oneShotFx';

/**
 * Clean, click-free polyphonic procedural One-Shot FX synthesizer.
 * Every triggered FX spawns a lightweight self-disposing voice routed BEFORE Tone.Limiter(-1)
 * with smooth attack/release envelopes so rapid clicking NEVER clicks or pops.
 */
export function playCleanOneShotFx(kind: OneShotFxKind, destination: Tone.ToneAudioNode): void {
  const now = Tone.now();
  const cleanupLater = (nodes: Tone.ToneAudioNode[], delayMs: number) => {
    window.setTimeout(() => {
      for (const n of nodes) {
        try {
          n.dispose();
        } catch {
          // already disposed
        }
      }
    }, delayMs);
  };

  switch (kind) {
    case 'riser': {
      const filter = new Tone.Filter({ type: 'bandpass', frequency: 350, Q: 2.5 }).connect(destination);
      const gain = new Tone.Gain(0.28).connect(filter);
      const noise = new Tone.Noise('white').connect(gain);
      const synth = new Tone.Synth({
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.25, decay: 0.1, sustain: 0.85, release: 0.3 },
        volume: -14,
      }).connect(filter);

      filter.frequency.setValueAtTime(300, now);
      filter.frequency.exponentialRampToValueAtTime(5200, now + 0.95);
      noise.start(now).stop(now + 1.0);
      synth.triggerAttack(180, now, 0.7);
      synth.frequency.exponentialRampToValueAtTime(1400, now + 0.95);
      synth.triggerRelease(now + 0.98);
      cleanupLater([noise, synth, gain, filter], 1600);
      break;
    }

    case 'bassDrop':
    case 'subDrop': {
      const synth = new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.012, decay: 0.7, sustain: 0.15, release: 0.35 },
        volume: -3,
      }).connect(destination);
      synth.triggerAttack(kind === 'subDrop' ? 105 : 145, now, 0.95);
      synth.frequency.exponentialRampToValueAtTime(34, now + 0.72);
      synth.triggerRelease(now + 0.78);
      cleanupLater([synth], 1400);
      break;
    }

    case 'scratch': {
      const bp = new Tone.Filter({ type: 'bandpass', frequency: 1200, Q: 3 }).connect(destination);
      const synth = new Tone.Synth({
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.01, decay: 0.28, sustain: 0.2, release: 0.08 },
        volume: -9,
      }).connect(bp);
      synth.triggerAttack(360, now, 0.8);
      synth.frequency.linearRampToValueAtTime(1150, now + 0.08);
      synth.frequency.linearRampToValueAtTime(220, now + 0.17);
      synth.frequency.linearRampToValueAtTime(920, now + 0.26);
      synth.triggerRelease(now + 0.3);
      cleanupLater([synth, bp], 700);
      break;
    }

    case 'horrorScreech': {
      const rev = new Tone.Freeverb({ roomSize: 0.75, wet: 0.55 }).connect(destination);
      const fm = new Tone.FMSynth({
        harmonicity: 5.13,
        modulationIndex: 14,
        envelope: { attack: 0.015, decay: 0.45, sustain: 0.1, release: 0.75 },
        volume: -11,
      }).connect(rev);
      fm.triggerAttackRelease('F#5', '8n', now, 0.7);
      fm.triggerAttackRelease('F5', '4n', now + 0.11, 0.75);
      cleanupLater([fm, rev], 1700);
      break;
    }

    case 'staticBurst':
    case 'vinylCrackle': {
      const hp = new Tone.Filter({ type: 'bandpass', frequency: 2800, Q: 1.4 }).connect(destination);
      const noise = new Tone.NoiseSynth({
        noise: { type: kind === 'vinylCrackle' ? 'brown' : 'pink' },
        envelope: { attack: 0.015, decay: kind === 'vinylCrackle' ? 0.12 : 0.26, sustain: 0, release: 0.08 },
        volume: -10,
      }).connect(hp);
      noise.triggerAttackRelease(kind === 'vinylCrackle' ? '16n' : '8n', now, 0.75);
      cleanupLater([noise, hp], 800);
      break;
    }

    case 'coin8bit': {
      const synth = new Tone.Synth({
        oscillator: { type: 'square' },
        envelope: { attack: 0.008, decay: 0.18, sustain: 0.2, release: 0.12 },
        volume: -11,
      }).connect(destination);
      synth.triggerAttackRelease('B5', '32n', now, 0.75);
      synth.triggerAttackRelease('E6', '8n', now + 0.08, 0.8);
      cleanupLater([synth], 700);
      break;
    }

    case 'laser8bit': {
      const synth = new Tone.Synth({
        oscillator: { type: 'square' },
        envelope: { attack: 0.006, decay: 0.2, sustain: 0.1, release: 0.08 },
        volume: -11,
      }).connect(destination);
      synth.triggerAttack(1500, now, 0.75);
      synth.frequency.exponentialRampToValueAtTime(140, now + 0.2);
      synth.triggerRelease(now + 0.22);
      cleanupLater([synth], 600);
      break;
    }

    case 'powerUp8bit': {
      const synth = new Tone.Synth({
        oscillator: { type: 'square' },
        envelope: { attack: 0.006, decay: 0.12, sustain: 0.35, release: 0.1 },
        volume: -12,
      }).connect(destination);
      ['C5', 'E5', 'G5', 'B5', 'C6'].forEach((n, idx) => {
        synth.triggerAttackRelease(n, '32n', now + idx * 0.065, 0.75);
      });
      cleanupLater([synth], 900);
      break;
    }

    case 'gameOver': {
      const synth = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.008, decay: 0.18, sustain: 0.3, release: 0.18 },
        volume: -8,
      }).connect(destination);
      ['A4', 'Ab4', 'G4', 'F#4'].forEach((n, idx) => {
        synth.triggerAttackRelease(n, '8n', now + idx * 0.16, 0.8);
      });
      cleanupLater([synth], 1200);
      break;
    }

    case 'bossHit':
    case 'cinematicBoom': {
      const rev = new Tone.Freeverb({ roomSize: 0.72, wet: 0.45 }).connect(destination);
      const sub = new Tone.MembraneSynth({
        pitchDecay: 0.08,
        octaves: 5,
        envelope: { attack: 0.008, decay: 0.55, sustain: 0, release: 0.35 },
        volume: -3,
      }).connect(rev);
      const lp = new Tone.Filter({ type: 'lowpass', frequency: 1400 }).connect(rev);
      const puff = new Tone.NoiseSynth({
        noise: { type: 'pink' },
        envelope: { attack: 0.01, decay: 0.35, sustain: 0, release: 0.25 },
        volume: -12,
      }).connect(lp);
      sub.triggerAttackRelease('C1', '4n', now, 0.95);
      puff.triggerAttackRelease('8n', now, 0.75);
      cleanupLater([sub, puff, lp, rev], 1700);
      break;
    }

    case 'glitchStutter': {
      const synth = new Tone.Synth({
        oscillator: { type: 'square' },
        envelope: { attack: 0.006, decay: 0.04, sustain: 0.1, release: 0.03 },
        volume: -12,
      }).connect(destination);
      [330, 520, 390, 740, 440, 880].forEach((f, idx) => {
        synth.triggerAttackRelease(f, '64n', now + idx * 0.055, 0.7);
      });
      cleanupLater([synth], 800);
      break;
    }

    case 'reverseCrash': {
      const hp = new Tone.Filter({ type: 'highpass', frequency: 3200 }).connect(destination);
      const noise = new Tone.NoiseSynth({
        noise: { type: 'white' },
        envelope: { attack: 0.58, decay: 0.08, sustain: 0, release: 0.15 },
        volume: -11,
      }).connect(hp);
      noise.triggerAttackRelease('2n', now, 0.8);
      cleanupLater([noise, hp], 1300);
      break;
    }

    case 'vocalYeah':
    case 'vocalHey': {
      const formant = new Tone.Filter({
        type: 'bandpass',
        frequency: kind === 'vocalYeah' ? 950 : 1350,
        Q: 4.5,
      }).connect(destination);
      const synth = new Tone.Synth({
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.02, decay: 0.22, sustain: 0.35, release: 0.15 },
        volume: -7,
      }).connect(formant);
      synth.triggerAttack(kind === 'vocalYeah' ? 240 : 320, now, 0.85);
      formant.frequency.linearRampToValueAtTime(kind === 'vocalYeah' ? 1650 : 920, now + 0.22);
      synth.triggerRelease(now + 0.26);
      cleanupLater([synth, formant], 800);
      break;
    }

    case 'cyberAlarm': {
      const lp = new Tone.Filter({ type: 'lowpass', frequency: 3400 }).connect(destination);
      const synth = new Tone.Synth({
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.01, decay: 0.12, sustain: 0.6, release: 0.08 },
        volume: -11,
      }).connect(lp);
      synth.triggerAttackRelease('A5', '16n', now, 0.7);
      synth.triggerAttackRelease('E5', '16n', now + 0.15, 0.7);
      synth.triggerAttackRelease('A5', '16n', now + 0.3, 0.7);
      cleanupLater([synth, lp], 900);
      break;
    }

    case 'industrialClang': {
      const bp = new Tone.Filter({ type: 'bandpass', frequency: 2400, Q: 2.5 }).connect(destination);
      const rev = new Tone.Freeverb({ roomSize: 0.65, wet: 0.45 }).connect(destination);
      bp.connect(rev);
      const fm = new Tone.FMSynth({
        harmonicity: 7.4,
        modulationIndex: 24,
        envelope: { attack: 0.006, decay: 0.45, sustain: 0.02, release: 0.5 },
        volume: -10,
      }).connect(bp);
      fm.triggerAttackRelease('C4', '8n', now, 0.85);
      cleanupLater([fm, bp, rev], 1500);
      break;
    }

    case 'airhorn': {
      const rev = new Tone.Freeverb({ roomSize: 0.6, wet: 0.35 }).connect(destination);
      const horn = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'fatsawtooth' } as never,
        envelope: { attack: 0.012, decay: 0.1, sustain: 0.85, release: 0.22 },
        volume: -12,
      }).connect(rev);
      horn.triggerAttackRelease(['F#4', 'C#5'], '16n', now, 0.75);
      horn.triggerAttackRelease(['F#4', 'C#5'], '16n', now + 0.12, 0.75);
      horn.triggerAttackRelease(['F#4', 'C#5'], '4n', now + 0.25, 0.85);
      cleanupLater([horn, rev], 1500);
      break;
    }
  }
}
