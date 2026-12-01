/**
 * Periodic Adhkar reminder scheduler (SPEC Section 8.3): surfaces an authentic
 * dhikr from the verified corpus through the configured channels (toast,
 * native notification, modal), honoring quiet hours and the interval.
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { signal } from 'birrstack-core';
import { loadAdhkar } from '../../data/loader';
import { isQuietHour } from './adhkar-store-schema';
import { adhkarSettings } from './adhkar-store';
import { pushToast } from '../../ui/toasts';
import { invokeCapability } from '../../core/capabilities';
import { t } from '../../i18n';

export interface DhikrPick {
  text: string;
  chapter: string;
}

/** Dismissable modal channel state (unlike the non-dismissable Salah Mode). */
export const reminderModal = signal<DhikrPick | null>(null);

let recent: string[] = [];
let lastFiredAt = 0;
let timer: ReturnType<typeof setInterval> | null = null;

export function dismissReminderModal(): void {
  reminderModal.value = null;
}

async function notifyDesktop(title: string, body: string): Promise<void> {
  // Native runtime first (validated capability), W3C Notification as the
  // plain-web fallback; degraded platforms skip the channel silently.
  const viaBridge = await invokeCapability<boolean>('notify.adhkarReminder', { title, body });
  if (viaBridge !== null) return;
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch {
    // notification channel unavailable on this platform; other channels still deliver
  }
}

async function deliver(): Promise<void> {
  try {
    const data = await loadAdhkar();
    const items = data.chapters.flatMap((ch) => ch.items.map((item) => ({ text: item.text, chapter: ch.category })));
    const pool = items.filter((item) => !recent.includes(item.text));
    const source = pool.length > 0 ? pool : items;
    const pick = source[Math.floor(Math.random() * source.length)];
    if (!pick) return;
    recent = [...recent, pick.text].slice(-30);

    const title = t('adhkar.reminderTitle');
    for (const channel of adhkarSettings.value.channels) {
      if (channel === 'toast') {
        pushToast(title, pick.text, 10000);
      } else if (channel === 'notification') {
        void notifyDesktop(title, pick.text);
      } else if (channel === 'modal') {
        reminderModal.value = pick;
      }
    }
  } catch {
    // dataset integrity failure: reminders skip silently rather than fake content
  }
}

function check(): void {
  const now = new Date();
  if (!adhkarSettings.value.remindersEnabled) return;
  if (isQuietHour(adhkarSettings.value, now.getHours() + now.getMinutes() / 60)) return;
  if (Date.now() - lastFiredAt < adhkarSettings.value.intervalMinutes * 60000) return;
  lastFiredAt = Date.now();
  void deliver();
}

/** Idempotent start; returns a disposer. */
export function startReminders(): () => void {
  if (timer === null) {
    timer = setInterval(check, 30000);
  }
  return () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Test seam: reset scheduler memory and stop the timer. */
export function resetReminderMemory(): void {
  recent = [];
  lastFiredAt = 0;
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}
