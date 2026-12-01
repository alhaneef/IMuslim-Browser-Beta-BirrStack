import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BANGS,
  instantAnswerRefs,
  rankCandidates,
  resolveBang,
  resetRateLimit,
  runSearch
} from './search-engine';
import { hijriToGregorian, resolveInstantAnswers } from './dataset-lookup';
import { setContentResolver, resetManifestCache } from '../../data/loader';
import { toHijri } from '../../islamic/hijri';

const PUBLIC_DIR = join(process.cwd(), 'public');

beforeEach(() => {
  resetRateLimit();
});

describe('instant answer parser', () => {
  it('recognizes ayah, hadith and hijri intents', () => {
    expect(instantAnswerRefs('ayah 2:255')).toEqual([{ kind: 'ayah', reference: 'ayah:2:255' }]);
    expect(instantAnswerRefs('verse 112:1')).toEqual([{ kind: 'ayah', reference: 'ayah:112:1' }]);
    expect(instantAnswerRefs('hadith bukhari 13')).toEqual([{ kind: 'hadith', reference: 'hadith:bukhari:13' }]);
    expect(instantAnswerRefs('hijri 21/06/1448')).toEqual([{ kind: 'hijri', reference: 'hijri:21:06:1448' }]);
    expect(instantAnswerRefs('plain query')).toEqual([]);
  });
});

describe('ranker', () => {
  it('scores by term coverage with title boost and dedupes by URL', () => {
    const ranked = rankCandidates('hijri calendar', [
      { title: 'Hijri calendar', url: 'https://a.example/x', snippet: 'The Hijri calendar', source: 'A' },
      { title: 'Hijri calendar', url: 'https://a.example/x?ref=1', snippet: 'duplicate', source: 'B' },
      { title: 'Something else', url: 'https://b.example/y', snippet: 'unrelated text', source: 'A' }
    ]);
    expect(ranked).toHaveLength(2);
    expect(ranked[0]?.title).toBe('Hijri calendar');
    expect(ranked[0]!.score).toBeGreaterThan(ranked[1]!.score);
  });

  it('is deterministic for identical inputs', () => {
    const candidates = [
      { title: 'T1', url: 'https://a/1', snippet: 'hijri umm al-qura', source: 'A' },
      { title: 'T2', url: 'https://b/2', snippet: 'hijri calendar', source: 'B' }
    ];
    expect(rankCandidates('hijri', candidates)).toEqual(rankCandidates('hijri', candidates));
  });
});

describe('bangs', () => {
  it('resolves bang prefixes case-insensitively', () => {
    expect(resolveBang('!w Umm al-Qura')).toEqual({
      bang: BANGS[0]!,
      term: 'Umm al-Qura'
    });
    expect(resolveBang('!W test')).toEqual({ bang: BANGS[0]!, term: 'test' });
    expect(resolveBang('no bang here')).toBeNull();
  });
});

describe('runSearch orchestration', () => {
  it('degrades a failing adapter to a health note without throwing', async () => {
    const failingFetch = async () => {
      throw new Error('network down');
    };
    const response = await runSearch('test query', failingFetch, async () => []);
    expect(response.results).toEqual([]);
    expect(response.adapters.every((a) => !a.ok)).toBe(true);
  });

  it('normalizes, dedupes and ranks across adapters with fixture payloads', async () => {
    const fetchLike = async (url: string) => {
      if (url.includes('wikipedia.org')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            query: {
              pages: {
                '1': { title: 'Hijri calendar', extract: 'The Hijri calendar...', content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Hijri_calendar' } } },
                '2': { title: 'Umm al-Qura', extract: 'The Umm al-Qura calendar...', content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Umm_al-Qura' } } }
              }
            }
          })
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          AbstractText: 'Hijri overview',
          AbstractURL: 'https://duckduckgo.com/hijri',
          Heading: 'Hijri',
          RelatedTopics: [{ Text: 'Hijri months', FirstURL: 'https://duckduckgo.com/months' }]
        })
      };
    };
    const response = await runSearch('hijri calendar', fetchLike, async () => []);
    expect(response.adapters.every((a) => a.ok)).toBe(true);
    expect(response.results.length).toBeGreaterThanOrEqual(2);
    expect(response.results[0]?.title).toContain('Hijri');
  });
});

describe('offline instant answers from bundled datasets', () => {
  beforeEach(() => {
    resetManifestCache();
    setContentResolver(async (path) => readFileSync(join(PUBLIC_DIR, path), 'utf8'));
  });

  it('answers ayah 2:255 from the bundled Uthmani dataset', async () => {
    const answers = await resolveInstantAnswers('ayah 2:255');
    expect(answers).toHaveLength(1);
    expect(answers[0]?.label).toBe('Al-Baqara 2:255');
    expect(answers[0]?.detail.length).toBeGreaterThan(20);
    expect(answers[0]?.detail).toContain(String.fromCharCode(0x0671)); // Uthmani alef-wasla
  });

  it('answers hadith references by the dataset ref number', async () => {
    const answers = await resolveInstantAnswers('hadith nawawi 13');
    expect(answers).toHaveLength(1);
    expect(answers[0]?.label).toContain('Nawawi');
    expect(answers[0]?.detail.length).toBeGreaterThan(10);
  });

  it('round-trips hijri dates through the Umm al-Qura calendar', async () => {
    // today's live-verified Hijri date: 21 Jumada al-Akhirah 1448 AH
    const gregorian = hijriToGregorian(1448, 6, 21);
    expect(gregorian).not.toBeNull();
    const back = toHijri(gregorian as Date, 'en');
    expect(back.year).toBe(1448);
    expect(back.month).toBe(6);
    expect(back.day).toBe(21);
  });
});
