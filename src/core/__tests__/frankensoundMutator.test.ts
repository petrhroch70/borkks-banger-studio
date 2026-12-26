import { describe, expect, it } from 'vitest';
import { FACTORY_FRANKEN_PATCHES } from '../frankensound/factoryPatches';
import { mutatePatch, PatchHistory } from '../frankensound/mutator';

function assertAllNumbersFiniteAndBounded(obj: unknown): void {
  if (typeof obj === 'number') {
    expect(Number.isFinite(obj)).toBe(true);
    expect(Number.isNaN(obj)).toBe(false);
    expect(obj).toBeGreaterThanOrEqual(0);
    expect(obj).toBeLessThanOrEqual(1);
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const val of Object.values(obj as Record<string, unknown>)) {
      assertAllNumbersFiniteAndBounded(val);
    }
  }
}

describe('Frankensound smart mutator & history', () => {
  it('never generates NaN, negative, or out-of-range parameters at 100% chaos', () => {
    for (const base of FACTORY_FRANKEN_PATCHES) {
      let current = base;
      for (let i = 0; i < 15; i += 1) {
        current = mutatePatch(current, 100);
        assertAllNumbersFiniteAndBounded(current.params);
        expect(current.params.common.volume).toBeGreaterThanOrEqual(0.6);
        expect(current.params.common.filterCutoff).toBeGreaterThanOrEqual(0.2);
      }
    }
  });

  it('supports bounded Undo/Redo history stack', () => {
    const history = new PatchHistory(20);
    const p0 = FACTORY_FRANKEN_PATCHES[0]!;
    const p1 = mutatePatch(p0, 60);
    history.push(p0);
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);

    const undone = history.undo(p1);
    expect(undone).toEqual(p0);
    expect(history.canRedo()).toBe(true);

    const redone = history.redo(p0);
    expect(redone).toEqual(p1);
  });
});
