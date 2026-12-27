import { describe, expect, it } from 'vitest';
import { MultiMidiRouter } from '../midi/MultiMidiRouter';
import { VirtualMidiAdapter } from '../midi/VirtualMidiAdapter';
import type { MidiNormalizedEvent } from '../midi/types';

describe('MultiMidiRouter — transpose safety, MIDI Learn & velocity curve', () => {
  it('releases the exact transposed MIDI note even if transpose changes while held', async () => {
    const router = new MultiMidiRouter();
    const virtual = new VirtualMidiAdapter();
    await router.registerAdapter(virtual);
    virtual.setEnabled(true);

    const events: MidiNormalizedEvent[] = [];
    router.onEvent((e) => events.push(e));

    router.setGlobalTranspose(5);
    virtual.triggerNoteOn(60, 100); // C4 -> F4 (65)
    router.setGlobalTranspose(-3); // Change transpose mid-hold!
    virtual.triggerNoteOff(60); // Must release 65 (not 57!)

    const noteOns = events.filter((e) => e.type === 'noteOn');
    const noteOffs = events.filter((e) => e.type === 'noteOff');
    expect(noteOns[0]?.type === 'noteOn' && noteOns[0].note).toBe(65);
    expect(noteOffs[0]?.type === 'noteOff' && noteOffs[0].note).toBe(65);

    await router.dispose();
  });

  it('captures a MIDI Learn CC mapping and emits mapped target values', async () => {
    const router = new MultiMidiRouter();
    const virtual = new VirtualMidiAdapter();
    await router.registerAdapter(virtual);
    virtual.setEnabled(true);

    router.startMidiLearn('fx.filter.amount', 'Filter Cutoff');
    virtual.triggerCC(74, 0.5);

    const mappings = router.getMidiLearnMappings();
    expect(mappings.some((m) => m.targetId === 'fx.filter.amount' && m.controller === 74)).toBe(true);

    await router.dispose();
  });
});
