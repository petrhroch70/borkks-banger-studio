import { describe, expect, it } from 'vitest';
import {
  applyVelocityCurve,
  clampTranspose,
  DEFAULT_APP_SETTINGS,
  sanitizeAppSettings,
} from '../config/appSettings';
import { MultiMidiRouter } from '../midi/MultiMidiRouter';
import { VirtualMidiAdapter } from '../midi/VirtualMidiAdapter';
import type { MidiNormalizedEvent } from '../midi/types';

describe('App Settings, Velocity Curves & MIDI Router Controls', () => {
  it('computes musical velocity curves safely within 0..1', () => {
    expect(applyVelocityCurve(0.5, 'linear')).toBeCloseTo(0.5, 4);
    expect(applyVelocityCurve(0.5, 'soft')).toBeGreaterThan(0.5);
    expect(applyVelocityCurve(0.5, 'hard')).toBeLessThan(0.5);
    expect(applyVelocityCurve(0.2, 'fixed100')).toBeCloseTo(100 / 127, 4);
    expect(applyVelocityCurve(Number.NaN, 'linear')).toBeGreaterThan(0);
    expect(applyVelocityCurve(999, 'soft')).toBeLessThanOrEqual(1);
  });

  it('clamps global transpose and sanitizes untrusted persisted settings', () => {
    expect(clampTranspose(24)).toBe(12);
    expect(clampTranspose(-99)).toBe(-12);
    expect(clampTranspose(Number.NaN)).toBe(0);

    const sanitized = sanitizeAppSettings({
      concertPitchHz: 432,
      velocityCurve: 'hard',
      globalTranspose: 5,
      showTooltips: false,
      disabledMidiDeviceIds: ['dev-1', 123],
      latencyMode: 'balanced',
    });
    expect(sanitized.concertPitchHz).toBe(432);
    expect(sanitized.velocityCurve).toBe('hard');
    expect(sanitized.globalTranspose).toBe(5);
    expect(sanitized.showTooltips).toBe(false);
    expect(sanitized.disabledMidiDeviceIds).toEqual(['dev-1']);
    expect(sanitized.latencyMode).toBe('balanced');

    expect(sanitizeAppSettings(null)).toEqual(DEFAULT_APP_SETTINGS);
  });

  it('applies global transpose cleanly without stuck notes and respects disabled MIDI devices', async () => {
    const router = new MultiMidiRouter();
    const virtual = new VirtualMidiAdapter();
    await router.registerAdapter(virtual);
    virtual.setEnabled(true);

    const received: MidiNormalizedEvent[] = [];
    router.onEvent((e) => received.push(e));

    // Transpose +2 semitones: press C4 (60) -> receives D4 (62); change transpose mid-hold -> release STILL releases D4 (62)!
    router.setGlobalTranspose(2);
    virtual.triggerNoteOn(60, 100);
    router.setGlobalTranspose(7);
    virtual.triggerNoteOff(60);

    expect(received.length).toBe(2);
    expect(received[0]?.type).toBe('noteOn');
    expect(received[0]?.type === 'noteOn' ? received[0].note : -1).toBe(62);
    expect(received[1]?.type).toBe('noteOff');
    expect(received[1]?.type === 'noteOff' ? received[1].note : -1).toBe(62);

    // Disable virtual keyboard input and ensure no further notes pass through
    const virtIn = virtual.getInputs()[0]!;
    router.setDeviceEnabled(virtIn.id, false);
    virtual.triggerNoteOn(64, 100);
    expect(received.length).toBe(2);

    await router.dispose();
  });
});
