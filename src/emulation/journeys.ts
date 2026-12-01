/**
 * Critical user journeys, scriptable and assertable (BirrStack emulator,
 * protocol 2A.6). BismiLLAH Ar-Rahman Ar-Raheem.
 *
 * Every journey runs against the REAL app mounted on the REAL bundled
 * datasets (filesystem resolver = the same bytes the SHA-256 manifest gates).
 * The journeys are executed by journeys.test.ts across the official device
 * profiles (desktop-1920, iphone-se, pixel-7).
 */
import type { Journey } from 'birrstack-emulator';

export const journeyDashboardWidgets: Journey = {
  name: 'dashboard renders the five sacred-content widgets and refresh works',
  platform: 'desktop-1920',
  steps: [
    { kind: 'assertExists', target: '.rail' },
    { kind: 'assertExists', target: '.card' },
    { kind: 'assertText', target: '.salah-count', pattern: /\d+[hm]/ },
    { kind: 'run', fn: ({ root }) => {
      const article = Array.from(root.querySelectorAll('article')).find(
        (a) => a.querySelector('.ayah-arabic')
      );
      const refresh = article?.querySelector('.card-refresh');
      if (!(refresh instanceof HTMLElement)) throw new Error('ayah refresh button not found');
      refresh.click();
    } },
    { kind: 'wait', ms: 500 },
    { kind: 'assertExists', target: '.ayah-arabic' },
    { kind: 'assertExists', target: '.hadith-arabic' },
    { kind: 'assertExists', target: '.dhikr-arabic' }
  ]
};

export const journeyQuranOpenSurah: Journey = {
  name: 'quran: navigate, open al-Faatiha, ayah cards render',
  platform: 'iphone-se',
  steps: [
    { kind: 'wait', ms: 80 },
    { kind: 'run', fn: ({ root }) => {
      const btn = Array.from(root.querySelectorAll('.rail-btn')).find(
        (b) => b.getAttribute('aria-label') === "Qur'an"
      );
      if (!btn) throw new Error("Qur'an rail button not found");
      (btn as HTMLElement).click();
    } },
    { kind: 'wait', ms: 150 },
    { kind: 'assertExists', target: '.surah-grid' },
    { kind: 'tap', target: '.surah-item' },
    { kind: 'wait', ms: 120 },
    { kind: 'assertExists', target: '.ayah-card' },
    { kind: 'assertExists', target: '.ayah-text' }
  ]
};

export const journeyHadithSearch: Journey = {
  name: 'hadith: search filters both languages with pagination',
  platform: 'pixel-7',
  steps: [
    { kind: 'run', fn: ({ root }) => {
      const btn = Array.from(root.querySelectorAll('.rail-btn')).find(
        (b) => b.getAttribute('aria-label') === 'Hadith'
      );
      if (!btn) throw new Error('Hadith rail button not found');
      (btn as HTMLElement).click();
    } },
    { kind: 'wait', ms: 200 },
    { kind: 'assertExists', target: '.hadith-card' },
    { kind: 'run', fn: ({ root }) => {
      const tab = Array.from(root.querySelectorAll('.tab')).find(
        (b) => b.textContent?.includes('Bukhari')
      );
      if (!tab) throw new Error('Bukhari tab not found');
      (tab as HTMLElement).click();
    } },
    { kind: 'wait', ms: 400 },
    { kind: 'type', target: '#hadith-search', text: 'fasting' },
    { kind: 'wait', ms: 80 },
    { kind: 'run', fn: ({ root }) => {
      const note = root.querySelector('.count-note');
      if (!note || !note.textContent || !note.textContent.includes('/')) {
        throw new Error('search count note missing');
      }
    } },
    { kind: 'tap', target: '.more-btn' },
    { kind: 'wait', ms: 40 },
    { kind: 'run', fn: ({ root }) => {
      const note = root.querySelector('.count-note');
      const visible = root.querySelectorAll('.hadith-card').length;
      if (!note) throw new Error('count note missing after load more');
      const shown = Number(note.textContent?.split('/')[0]?.trim() ?? '0');
      if (shown !== visible) throw new Error(`count note ${shown} != rendered ${visible}`);
      if (shown <= 50) throw new Error('load more did not grow the visible list');
    } }
  ]
};

export const CRITICAL_JOURNEYS: readonly Journey[] = [
  journeyDashboardWidgets,
  journeyQuranOpenSurah,
  journeyHadithSearch
];
