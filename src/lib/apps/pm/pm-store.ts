/**
 * Project management state (BirrStack signals), persisted through the
 * schema-versioned store. Pure validation lives in pm-schema.ts. PM text is
 * user input and is never injected as HTML anywhere (SPEC Section 15.1).
 * BismiLLAH Ar-Rahman Ar-Raheem.
 */
import { computed, signal } from 'birrstack-core';
import { loadStore, saveStore } from '../../core/storage';
import {
  makeId,
  normalizePmState,
  type Project,
  type ProjectStatus,
  type PmState,
  type Task
} from './pm-schema';

const PM_KEY = 'imuslim.pm';
const PM_SCHEMA_VERSION = 1;

function loadInitial(): PmState {
  return normalizePmState(loadStore<unknown>(PM_KEY, PM_SCHEMA_VERSION));
}

export const pm = signal<PmState>(loadInitial());

function persist(): void {
  saveStore(PM_KEY, PM_SCHEMA_VERSION, pm.value);
}

export function addProject(name: string): Project | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return null;
  const project: Project = { id: makeId(), name: trimmed, status: 'active', createdAt: Date.now() };
  pm.value = { ...pm.value, projects: [...pm.value.projects, project] };
  persist();
  return project;
}

export function setProjectStatus(id: string, status: ProjectStatus): void {
  pm.value = {
    ...pm.value,
    projects: pm.value.projects.map((p) => (p.id === id ? { ...p, status } : p))
  };
  persist();
}

export function deleteProject(id: string): void {
  pm.value = {
    ...pm.value,
    projects: pm.value.projects.filter((p) => p.id !== id),
    tasks: pm.value.tasks.filter((t) => t.projectId !== id)
  };
  persist();
}

export function addTask(title: string, projectId = ''): Task | null {
  const trimmed = title.trim();
  if (trimmed.length === 0) return null;
  const task: Task = { id: makeId(), projectId, title: trimmed, done: false, createdAt: Date.now() };
  pm.value = { ...pm.value, tasks: [...pm.value.tasks, task] };
  persist();
  return task;
}

export function toggleTask(id: string): void {
  pm.value = {
    ...pm.value,
    tasks: pm.value.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
  };
  persist();
}

export function deleteTask(id: string): void {
  pm.value = { ...pm.value, tasks: pm.value.tasks.filter((t) => t.id !== id) };
  persist();
}

export const inboxTasks = computed(() => pm.value.tasks.filter((t) => t.projectId === ''));

export type { Project, ProjectStatus, PmState, Task };
