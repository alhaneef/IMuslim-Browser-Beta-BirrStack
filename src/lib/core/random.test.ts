import { describe, expect, it } from 'vitest';
import { pickWithoutRepeat, pushRecent } from './random';

describe('no-repeat random selection', () => {
  const items = ['a', 'b', 'c', 'd', 'e'];

  it('never picks an item already in the recent window when alternatives exist', () => {
    for (const recent of [['a'], ['a', 'b'], ['a', 'b', 'c']]) {
      for (let i = 0; i < 50; i++) {
        const picked = pickWithoutRepeat(items, recent, () => 0.999);
        expect(recent).not.toContain(picked);
      }
    }
  });

  it('falls back to the full list when everything is excluded', () => {
    const picked = pickWithoutRepeat(['a'], ['a'], () => 0);
    expect(picked).toBe('a');
  });

  it('throws on an empty list', () => {
    expect(() => pickWithoutRepeat([], [])).toThrow();
  });

  it('is deterministic given the same random source', () => {
    const a = pickWithoutRepeat(items, [], () => 0.3);
    const b = pickWithoutRepeat(items, [], () => 0.3);
    expect(a).toBe(b);
  });

  it('bounds the recent history to the window size', () => {
    const next = pushRecent(['1', '2', '3', '4'], '5', 3);
    expect(next).toEqual(['3', '4', '5']);
  });
});
