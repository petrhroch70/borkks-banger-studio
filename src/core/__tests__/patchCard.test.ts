import { describe, expect, it } from 'vitest';
import { FACTORY_FRANKEN_PATCHES } from '../frankensound/factoryPatches';
import { decodePatchFromUrlParam, encodePatchToUrlParam } from '../viral/patchCard';

describe('Patch Card Base64 URL codec', () => {
  it('round-trips all 15 factory Frankensound patches across all 5 chassis', () => {
    for (const original of FACTORY_FRANKEN_PATCHES) {
      const encoded = encodePatchToUrlParam(original);
      expect(encoded.length).toBeGreaterThan(20);
      expect(encoded).not.toMatch(/[+/=]/); // URL-safe base64

      const decoded = decodePatchFromUrlParam(encoded);
      expect(decoded).not.toBeNull();
      expect(decoded!.chassis).toBe(original.chassis);
      expect(decoded!.name).toBe(original.name);
      expect(decoded!.params.common.filterCutoff).toBeCloseTo(
        original.params.common.filterCutoff,
        5
      );
    }
  });

  it('rejects corrupted, empty, or oversized URL payloads safely', () => {
    expect(decodePatchFromUrlParam('')).toBeNull();
    expect(decodePatchFromUrlParam('%%%not-valid-base64%%%')).toBeNull();
    expect(decodePatchFromUrlParam(btoa('{"v":99,"c":"invalid"}'))).toBeNull();
    expect(decodePatchFromUrlParam('A'.repeat(10000))).toBeNull();
  });
});
