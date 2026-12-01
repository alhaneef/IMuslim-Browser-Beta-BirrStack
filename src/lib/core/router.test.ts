import { describe, expect, it } from 'vitest';
import { hashFor, isRouteId, parseHash } from './router';

describe('router', () => {
  it('parses valid routes', () => {
    expect(parseHash('#/settings')).toBe('settings');
    expect(parseHash('#/quran')).toBe('quran');
    expect(parseHash('#dashboard')).toBe('dashboard');
    expect(parseHash('#/quran?x=1')).toBe('quran');
    expect(parseHash('#/search#anchor')).toBe('search');
  });

  it('falls back to dashboard for empty or unknown hashes', () => {
    expect(parseHash('')).toBe('dashboard');
    expect(parseHash('#/')).toBe('dashboard');
    expect(parseHash('#/nope')).toBe('dashboard');
    expect(parseHash('#')).toBe('dashboard');
  });

  it('validates route ids', () => {
    expect(isRouteId('dashboard')).toBe(true);
    expect(isRouteId('settings')).toBe(true);
    expect(isRouteId('evil')).toBe(false);
    expect(isRouteId('')).toBe(false);
  });

  it('hashFor builds canonical hashes', () => {
    expect(hashFor('settings')).toBe('#/settings');
    expect(hashFor('dashboard')).toBe('#/dashboard');
  });
});
