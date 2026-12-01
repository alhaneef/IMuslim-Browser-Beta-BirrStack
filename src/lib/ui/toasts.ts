/**
 * Toast notifications (SPEC Section 8.3 channels) - plain text only, stacked
 * to at most three, auto-dismissing. No emojis (UI standard Section 2).
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { signal } from 'birrstack-core';

export interface Toast {
  id: number;
  title: string;
  text: string;
}

export const TOAST_STACK_MAX = 3;

let nextId = 1;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

export const toasts = signal<Toast[]>([]);

export function pushToast(title: string, text: string, timeoutMs = 5000): number {
  const id = nextId++;
  toasts.value = [...toasts.value, { id, title, text }].slice(-TOAST_STACK_MAX);
  timers.set(
    id,
    setTimeout(() => {
      dismissToast(id);
    }, timeoutMs)
  );
  return id;
}

export function dismissToast(id: number): void {
  const timer = timers.get(id);
  if (timer !== undefined) {
    clearTimeout(timer);
    timers.delete(id);
  }
  toasts.value = toasts.value.filter((t) => t.id !== id);
}

/** Test and teardown helper: clears every toast and pending timer. */
export function clearToasts(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  toasts.value = [];
}
