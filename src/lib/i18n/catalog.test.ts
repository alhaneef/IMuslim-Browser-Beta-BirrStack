import { describe, expect, it } from 'vitest';
import { en } from './en';
import { ar } from './ar';

describe('translation catalogs', () => {
  it('Arabic provides every English key', () => {
    const enKeys = Object.keys(en);
    for (const key of enKeys) {
      expect(key in ar, `missing Arabic translation for "${key}"`).toBe(true);
    }
  });

  it('Arabic provides no extra keys', () => {
    const enKeys = new Set(Object.keys(en));
    for (const key of Object.keys(ar)) {
      expect(enKeys.has(key), `Arabic has extra key "${key}"`).toBe(true);
    }
  });

  it('all values are non-empty strings', () => {
    for (const [key, value] of Object.entries({ ...en, ...ar })) {
      expect(typeof value, `non-string value for "${key}"`).toBe('string');
      expect((value as string).length, `empty value for "${key}"`).toBeGreaterThan(0);
    }
  });
});
