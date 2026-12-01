/**
 * Arabic text normalization for diacritic-insensitive matching
 * (SPEC Section 7.3, 6.5): strips tashkeel and tatweel, unifies alef and
 * yaa variants. Used by hadith search, Qur'an search, and IMuslim Search.
 */

const TASHKEEL = /[\u064B-\u0652\u0670\u0640]/g; // harakat, small-alef, tatweel
const ALEF_VARIANTS = /[\u0623\u0625\u0622]/g; // alef with hamza forms -> bare alef
const ALEF_WASLA = /\u0671/g; // alef wasla -> bare alef (kept separately from tashkeel set)
const YAA_ALIF_MAQSURA = /\u0649/g; // alif maqsura -> yaa

export function normalizeArabic(text: string): string {
  return text
    .replace(TASHKEEL, '')
    .replace(ALEF_WASLA, '\u0627')
    .replace(ALEF_VARIANTS, '\u0627')
    .replace(YAA_ALIF_MAQSURA, '\u064A')
    .toLowerCase();
}

/** Case- and whitespace-collapsed search token for Latin text. */
export function normalizeLatin(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** True when every space-separated query term appears in the normalized haystack. */
export function matchesQuery(haystack: string, query: string): boolean {
  const hay = normalizeArabic(normalizeLatin(haystack));
  const terms = normalizeLatin(query).split(' ').filter((term) => term.length > 0);
  if (terms.length === 0) return true;
  return terms.every((term) => hay.includes(normalizeArabic(term)));
}
