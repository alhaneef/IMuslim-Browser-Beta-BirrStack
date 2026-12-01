import { describe, expect, it } from 'vitest';
import {
  forCount,
  makeId,
  normalizePmState,
  PM_STATE_DEFAULTS,
  TITLE_MAX
} from './pm-schema';

describe('pm schema normalization', () => {
  it('falls back to defaults for garbage input', () => {
    expect(normalizePmState('x')).toEqual(PM_STATE_DEFAULTS);
    expect(normalizePmState(42)).toEqual(PM_STATE_DEFAULTS);
  });

  it('keeps valid projects and tasks, drops invalid rows', () => {
    const state = normalizePmState({
      projects: [
        { id: 'a', name: 'Mushaf revision', createdAt: 1000, status: 'active' },
        { name: 'no createdAt', createdAt: 'x' },
        { id: 'b', name: '   ', createdAt: 1000 }
      ],
      tasks: [
        { id: 't1', projectId: 'a', title: 'Review page 12', done: false, createdAt: 1000 },
        { title: 'no createdAt' },
        { id: 't2', projectId: 'a', title: 'x'.repeat(TITLE_MAX + 5), createdAt: 1000 }
      ]
    });
    expect(state.projects).toHaveLength(1);
    expect(state.projects[0]?.name).toBe('Mushaf revision');
    expect(state.tasks).toHaveLength(2);
    expect(state.tasks[1]?.title).toHaveLength(TITLE_MAX);
  });

  it('caps collections at the declared bounds', () => {
    const projects = Array.from({ length: 150 }, (_, i) => ({ id: 'p' + i, name: 'P' + i, createdAt: i }));
    const state = normalizePmState({ projects });
    expect(state.projects).toHaveLength(100);
  });

  it('normalizes unknown statuses to active and coerces missing ids', () => {
    const state = normalizePmState({ projects: [{ name: 'P', createdAt: 1, status: 'bogus' }] });
    expect(state.projects[0]?.status).toBe('active');
    expect(typeof state.projects[0]?.id).toBe('string');
    expect(state.projects[0]?.id?.length).toBeGreaterThan(2);
  });

  it('makeId produces unique ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => makeId()));
    expect(ids.size).toBe(200);
  });

  it('forCount filters by project and done state', () => {
    const tasks = normalizePmState({
      tasks: [
        { id: '1', projectId: 'a', title: 'x', done: true, createdAt: 1 },
        { id: '2', projectId: 'a', title: 'y', done: false, createdAt: 1 },
        { id: '3', projectId: 'b', title: 'z', done: true, createdAt: 1 }
      ]
    }).tasks;
    expect(forCount(tasks, 'a', true)).toBe(1);
    expect(forCount(tasks, 'a', false)).toBe(1);
    expect(forCount(tasks, 'a')).toBe(2);
    expect(forCount(tasks, 'b', true)).toBe(1);
  });
});
