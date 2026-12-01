import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearToasts, dismissToast, pushToast, toasts, TOAST_STACK_MAX } from './toasts';

afterEach(() => {
  clearToasts();
  vi.useRealTimers();
});

describe('toast store', () => {
  it('pushes a toast with title and plain text', () => {
    const id = pushToast('Adhkar reminder', 'SubhaanALLAH wa bihamdih');
    expect(toasts.value).toHaveLength(1);
    expect(toasts.value[0]?.id).toBe(id);
    expect(toasts.value[0]?.title).toBe('Adhkar reminder');
    expect(toasts.value[0]?.text).toBe('SubhaanALLAH wa bihamdih');
  });

  it('stacks at most three toasts, dropping the oldest', () => {
    pushToast('one', '1');
    pushToast('two', '2');
    pushToast('three', '3');
    pushToast('four', '4');
    expect(toasts.value).toHaveLength(TOAST_STACK_MAX);
    expect(toasts.value.map((t) => t.title)).toEqual(['two', 'three', 'four']);
  });

  it('auto-dismisses after the timeout', () => {
    vi.useFakeTimers();
    pushToast('temp', 'auto', 5000);
    expect(toasts.value).toHaveLength(1);
    vi.advanceTimersByTime(5001);
    expect(toasts.value).toHaveLength(0);
  });

  it('dismissToast removes a specific toast and clears its timer', () => {
    vi.useFakeTimers();
    const id = pushToast('x', 'y', 5000);
    dismissToast(id);
    expect(toasts.value).toHaveLength(0);
    vi.advanceTimersByTime(6000);
    expect(toasts.value).toHaveLength(0);
  });

  it('dismissToast on an unknown id is a safe no-op', () => {
    expect(() => dismissToast(99999)).not.toThrow();
  });
});
