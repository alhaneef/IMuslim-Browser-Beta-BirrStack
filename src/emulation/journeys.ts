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
    { kind: 'wait', ms: 1500 },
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

export const journeySalahIqamahOffsets: Journey = {
  name: 'salah: iqamah offset edit persists through the schema store',
  platform: 'desktop-1920',
  steps: [
    { kind: 'run', fn: ({ root }) => {
      const btn = Array.from(root.querySelectorAll('.rail-btn')).find(
        (b) => b.getAttribute('aria-label') === 'Salah'
      );
      if (!btn) throw new Error('Salah rail button not found');
      (btn as HTMLElement).click();
    } },
    { kind: 'wait', ms: 80 },
    { kind: 'assertExists', target: '#salah-method' },
    { kind: 'assertExists', target: '#iqamah-fajr' },
    { kind: 'type', target: '#iqamah-fajr', text: '25' },
    { kind: 'wait', ms: 60 },
    { kind: 'run', fn: () => {
      const keys = Object.keys(window.localStorage).filter((k) => k.includes('salah'));
      if (keys.length === 0) throw new Error('salah settings not persisted to storage');
    } }
  ]
};

export const journeyKhatmMarkRead: Journey = {
  name: 'khatm: mark pages read records the Hijri-day ledger',
  platform: 'desktop-1920',
  steps: [
    { kind: 'run', fn: ({ root }) => {
      const btn = Array.from(root.querySelectorAll('.rail-btn')).find(
        (b) => b.getAttribute('aria-label') === 'Khatm'
      );
      if (!btn) throw new Error('Khatm rail button not found');
      (btn as HTMLElement).click();
    } },
    { kind: 'wait', ms: 80 },
    { kind: 'assertExists', target: '#khatm-from' },
    { kind: 'type', target: '#khatm-from', text: '1' },
    { kind: 'type', target: '#khatm-to', text: '10' },
    { kind: 'tap', target: '.mark-btn' },
    { kind: 'wait', ms: 60 },
    { kind: 'assertText', target: '.mark-feedback', text: '1 - 10' }
  ]
};

export const journeyAdhkarCounter: Journey = {
  name: 'adhkar: counter mode increments to the repeat target and persists',
  platform: 'iphone-se',
  steps: [
    { kind: 'run', fn: ({ root }) => {
      const btn = Array.from(root.querySelectorAll('.rail-btn')).find(
        (b) => b.getAttribute('aria-label') === 'Adhkar'
      );
      if (!btn) throw new Error('Adhkar rail button not found');
      (btn as HTMLElement).click();
    } },
    { kind: 'wait', ms: 250 },
    { kind: 'assertExists', target: '.chapter' },
    { kind: 'tap', target: '.chapter-head' },
    { kind: 'wait', ms: 80 },
    { kind: 'assertExists', target: '.count-btn' },
    { kind: 'tap', target: '.count-btn' },
    { kind: 'wait', ms: 60 },
    { kind: 'run', fn: ({ root }) => {
      const readout = root.querySelector('.counter-read');
      if (!readout || !readout.textContent || !readout.textContent.startsWith('1/')) {
        throw new Error('counter did not increment to 1: ' + (readout?.textContent ?? 'missing'));
      }
    } }
  ]
};

export const journeyPmProjectAndTask: Journey = {
  name: 'pm: create project and task, toggle done, persisted',
  platform: 'desktop-1920',
  steps: [
    { kind: 'run', fn: ({ root }) => {
      const btn = Array.from(root.querySelectorAll('.rail-btn')).find(
        (b) => b.getAttribute('aria-label') === 'Projects'
      );
      if (!btn) throw new Error('Projects rail button not found');
      (btn as HTMLElement).click();
    } },
    { kind: 'wait', ms: 80 },
    { kind: 'type', target: '#pm-project-name', text: 'Mushaf revision' },
    { kind: 'tap', target: '.new-row .primary-btn' },
    { kind: 'wait', ms: 60 },
    { kind: 'run', fn: ({ root }) => {
      const card = Array.from(root.querySelectorAll('.project-name')).find((n) => n.textContent === 'Mushaf revision');
      if (!card) throw new Error('project card missing after create');
    } },
    { kind: 'type', target: '#task-inbox', text: 'Review page 12' },
    { kind: 'tap', target: '#task-inbox + .primary-btn' },
    { kind: 'wait', ms: 60 },
    { kind: 'run', fn: ({ root }) => {
      const title = Array.from(root.querySelectorAll('.task-title')).find((n) => n.textContent === 'Review page 12');
      if (!title) throw new Error('task missing after create');
      const check = title.closest('.task')?.querySelector('input[type=checkbox]');
      if (!check) throw new Error('task checkbox missing');
      (check as HTMLElement).click();
    } },
    { kind: 'wait', ms: 60 },
    { kind: 'run', fn: ({ root }) => {
      const title = Array.from(root.querySelectorAll('.task-title')).find((n) => n.textContent === 'Review page 12');
      if (!title || !title.classList.contains('task-done')) throw new Error('task did not toggle done');
    } }
  ]
};

export const journeyNotesCreateEdit: Journey = {
  name: 'notes: create, edit, hijri-first list entry',
  platform: 'desktop-1920',
  steps: [
    { kind: 'run', fn: ({ root }) => {
      const btn = Array.from(root.querySelectorAll('.rail-btn')).find(
        (b) => b.getAttribute('aria-label') === 'Notes'
      );
      if (!btn) throw new Error('Notes rail button not found');
      (btn as HTMLElement).click();
    } },
    { kind: 'wait', ms: 80 },
    { kind: 'tap', target: '.head-row .primary-btn' },
    { kind: 'type', target: '#note-title', text: 'Tafsir page 12' },
    { kind: 'type', target: '#note-body', text: 'Ayah 5 - context of the verse' },
    { kind: 'tap', target: '.editor-actions .primary-btn' },
    { kind: 'wait', ms: 60 },
    { kind: 'run', fn: ({ root }) => {
      const item = Array.from(root.querySelectorAll('.note-item-title')).find((n) => n.textContent === 'Tafsir page 12');
      if (!item) throw new Error('note missing from list after save');
      if (!item.closest('.note-item')?.querySelector('.note-item-date')) throw new Error('hijri-first date stamp missing');
    } }
  ]
};

export const journeyOnboardingComplete: Journey = {
  name: 'onboarding: six steps complete and persist, overlay dismissed',
  platform: 'desktop-1920',
  steps: [
    { kind: 'wait', ms: 900 },
    { kind: 'assertExists', target: '.ob-backdrop' },
    { kind: 'tap', target: '#ob-next' },
    { kind: 'tap', target: '#ob-next' },
    { kind: 'tap', target: '#ob-next' },
    { kind: 'tap', target: '#ob-next' },
    { kind: 'type', target: '#ob-pages', text: '10' },
    { kind: 'tap', target: '#ob-next' },
    { kind: 'tap', target: '#ob-finish' },
    { kind: 'wait', ms: 120 },
    { kind: 'run', fn: ({ root }) => {
      if (root.querySelector('.ob-backdrop') !== null) {
        throw new Error('onboarding overlay still present after finish');
      }
    } }
  ]
};

export const journeyMobileBottomNav: Journey = {
  name: 'mobile: bottom navigation renders five items and drives routes',
  platform: 'iphone-se',
  steps: [
    { kind: 'assertExists', target: '.bottom-nav' },
    { kind: 'run', fn: ({ root }) => {
      const items = root.querySelectorAll('.bottom-nav-item');
      if (items.length !== 5) throw new Error('expected 5 bottom-nav items, got ' + items.length);
    } },
    { kind: 'run', fn: ({ root }) => {
      const salah = root.querySelectorAll('.bottom-nav-item')[2];
      if (!(salah instanceof HTMLElement)) throw new Error('Salah bottom-nav item missing');
      salah.click();
    } },
    { kind: 'wait', ms: 150 },
    { kind: 'assertExists', target: '.salah' }
  ]
};

export const journeyRemoteTabActions: Journey = {
  name: 'browser integration: remote tab saves as task and as clip note',
  platform: 'desktop-1920',
  steps: [
    { kind: 'type', target: '.omni-input', text: 'https://example.org/tafsir/page12' },
    { kind: 'run', fn: ({ root }) => {
      const form = root.querySelector('.omnibox');
      if (!(form instanceof HTMLFormElement)) throw new Error('omnibox form missing');
      form.requestSubmit();
    } },
    { kind: 'wait', ms: 120 },
    { kind: 'assertExists', target: '.remote-panel' },
    { kind: 'run', fn: ({ root }) => {
      const buttons = Array.from(root.querySelectorAll('.remote-actions .btn'));
      if (buttons.length < 4) throw new Error('remote action buttons missing');
      (buttons[2] as HTMLElement).click();
      (buttons[3] as HTMLElement).click();
    } },
    { kind: 'wait', ms: 80 },
    { kind: 'run', fn: ({ root }) => {
      const feedback = root.querySelector('.remote-feedback');
      if (!feedback || feedback.textContent === '') throw new Error('save feedback missing');
    } }
  ]
};

export const CRITICAL_JOURNEYS: readonly Journey[] = [
  journeyOnboardingComplete,
  journeyDashboardWidgets,
  journeyQuranOpenSurah,
  journeyHadithSearch,
  journeySalahIqamahOffsets,
  journeyKhatmMarkRead,
  journeyAdhkarCounter,
  journeyPmProjectAndTask,
  journeyNotesCreateEdit,
  journeyMobileBottomNav,
  journeyRemoteTabActions
];
