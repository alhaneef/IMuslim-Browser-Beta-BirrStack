import { describe, expect, it } from 'vitest';
import { matchesQuery, normalizeArabic } from './normalize';

describe('arabic normalization', () => {
  it('strips tashkeel and tatweel', () => {
    expect(normalizeArabic('ٱلْحَمْدُ لِلَّهِ')).toBe('الحمد لله');
    expect(normalizeArabic('رَبِّ ٱلْعَٰلَمِينَ')).not.toMatch(/[\u064B-\u0652\u0670\u0640]/);
  });

  it('unifies alef variants and alif maqsura', () => {
    expect(normalizeArabic('أَحَد')).toBe(normalizeArabic('احد'));
    expect(normalizeArabic('إِنَّ')).toBe(normalizeArabic('ان'));
    expect(normalizeArabic('عَلَى')).toBe(normalizeArabic('علي'));
  });

  it('matches diacritic-insensitively with alef variants', () => {
    expect(matchesQuery('ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', 'الحمد')).toBe(true);
    expect(matchesQuery('أَعُوذُ بِاللَّهِ', 'اعوذ')).toBe(true);
    expect(matchesQuery('قال رسول الله', 'عيسى')).toBe(false);
  });

  it('requires all query terms (multi-term AND)', () => {
    expect(matchesQuery('قال رسول الله صلى الله عليه وسلم', 'رسول الله')).toBe(true);
    expect(matchesQuery('قال رسول الله', 'رسول عيسى')).toBe(false);
  });

  it('matches latin text case-insensitively', () => {
    expect(matchesQuery('Narrated Umar bin Al-Khattab', 'umar khattab')).toBe(true);
  });

  it('empty query matches everything', () => {
    expect(matchesQuery('anything', '')).toBe(true);
    expect(matchesQuery('anything', '   ')).toBe(true);
  });
});
