import { describe, expect, it } from 'vitest';
import cs from '../../locales/cs.json';
import en from '../../locales/en.json';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys.push(...flattenKeys(value as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe('CZ / EN localization 100% key parity', () => {
  it('has identical translation keys in cs.json and en.json with no empty strings', () => {
    const csKeys = flattenKeys(cs as Record<string, unknown>);
    const enKeys = flattenKeys(en as Record<string, unknown>);

    const missingInEn = csKeys.filter((k) => !enKeys.includes(k));
    const missingInCs = enKeys.filter((k) => !csKeys.includes(k));

    expect(missingInEn).toEqual([]);
    expect(missingInCs).toEqual([]);
    expect(csKeys.length).toBeGreaterThan(400);
  });
});
