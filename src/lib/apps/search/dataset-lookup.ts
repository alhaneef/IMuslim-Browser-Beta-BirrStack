/**
 * Instant-answer dataset lookup (SPEC Section 5.2): ayah references, hadith
 * references, and Hijri date conversions answered entirely from the bundled
 * verified datasets — fully offline, zero network.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { loadHadithCollection, loadSurah } from '../../data/loader';
import { toHijri } from '../../islamic/hijri';
import { instantAnswerRefs, type InstantAnswer, type InstantAnswerRef } from './search-engine';

/**
 * Hijri → Gregorian via binary search over the Umm al-Qura calendar
 * (Intl islamic-umalqura). Bounded to ±400 days around a Julian estimate so
 * the search always terminates on the exact matching day.
 */
export function hijriToGregorian(hy: number, hm: number, hd: number): Date | null {
  if (hm < 1 || hm > 12 || hd < 1 || hd > 30) return null;
  const approxMs = Date.UTC(2000, 0, 1) + ((hy - 1420) * 354.367 + (hm - 1) * 29.5 + (hd - 1)) * 86400000;
  let low = approxMs - 400 * 86400000;
  let high = approxMs + 400 * 86400000;
  const hijriKey = (ms: number): [number, number, number] => {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(ms));
    const get = (type: string): number => Number.parseInt(parts.find((p) => p.type === type)?.value ?? '0', 10);
    return [get('year'), get('month'), get('day')];
  };
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const [ky, km, kd] = hijriKey(mid);
    const cmp = ky !== hy ? ky - hy : km !== hm ? km - hm : kd - hd;
    if (cmp === 0) return new Date(mid);
    if (cmp < 0) low = mid + 1;
    else high = mid - 1;
  }
  return null;
}

/** Resolve one parsed instant-answer reference (exported for the client). */
export async function resolveInstantRef(ref: InstantAnswerRef): Promise<InstantAnswer | null> {
  if (ref.kind === 'ayah') {
    const [, surahStr, ayahStr] = ref.reference.split(':');
    const surah = Number.parseInt(surahStr ?? '0', 10);
    const ayahInSurah = Number.parseInt(ayahStr ?? '0', 10);
    if (surah < 1 || surah > 114 || ayahInSurah < 1) return null;
    const data = await loadSurah(surah);
    const ayah = data.ayahs[ayahInSurah - 1];
    if (!ayah) return null;
    return {
      kind: 'ayah',
      label: data.en + ' ' + surah + ':' + ayahInSurah,
      detail: ayah.t + (ayah.en ? '\n' + ayah.en : '')
    };
  }
  if (ref.kind === 'hadith') {
    const [, collectionId, numberStr] = ref.reference.split(':');
    const collection = await loadHadithCollection(collectionId ?? 'nawawi');
    const number = Number.parseInt(numberStr ?? '0', 10);
    const entry = collection.hadiths.find((h) => h.ref?.hadith === number || h.n === number || h.an === number);
    if (!entry) return null;
    return {
      kind: 'hadith',
      label: collection.name + ' #' + number,
      detail: entry.ar + (entry.en ? '\n' + entry.en : '')
    };
  }
  // hijri: reference is hijri:d:m:year (the user's entered date)
  const [, dStr, mStr, yStr] = ref.reference.split(':');
  const gregorian = hijriToGregorian(Number.parseInt(yStr ?? '0', 10), Number.parseInt(mStr ?? '0', 10), Number.parseInt(dStr ?? '0', 10));
  if (gregorian === null) return null;
  const hijri = toHijri(gregorian, 'en');
  return {
    kind: 'hijri',
    label: 'Hijri ' + hijri.day + '/' + hijri.month + '/' + hijri.year,
    detail: 'Gregorian: ' + gregorian.toISOString().slice(0, 10)
  };
}

/** Resolve every recognized instant-answer intent for a raw query, offline. */
export async function resolveInstantAnswers(query: string): Promise<InstantAnswer[]> {
  const answers: InstantAnswer[] = [];
  for (const ref of instantAnswerRefs(query)) {
    try {
      const answer = await resolveInstantRef(ref);
      if (answer !== null) answers.push(answer);
    } catch {
      // integrity failure or unknown reference: skip rather than fake content
    }
  }
  return answers;
}
