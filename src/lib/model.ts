import { isDateString } from './dates.ts';

/** Marks files and stored documents written by this app. */
export const APP_ID = 'home-project-planner';
/** Versions 1–3 were the original app's snapshot format; 4 is the rebuilt app. */
export const DATA_VERSION = 4;

export const UNITS = ['day', 'week', 'month', 'year'] as const;
export type Unit = (typeof UNITS)[number];

export interface Completion {
  id: string;
  /** Local calendar date (YYYY-MM-DD) the task was done. */
  date: string;
  note?: string;
}

export interface Task {
  id: string;
  name: string;
  icon: string;
  /** Repeat every `every` `unit`s, counted from the most recent completion. */
  every: number;
  unit: Unit;
  notes: string;
  /** Optional http(s) link, e.g. where to reorder a filter. */
  link: string;
  history: Completion[];
  /**
   * Explicitly chosen next due date: the first due date of a new task, a snooze or a
   * manual change. A newer completion clears it so the normal schedule takes over.
   */
  dueDate?: string;
  /** Which suggestion this task was created from, if any. */
  starterId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HomeData {
  app: typeof APP_ID;
  version: typeof DATA_VERSION;
  tasks: Task[];
}

export const LIMITS = {
  name: 120,
  notes: 5000,
  note: 1000,
  link: 2000,
  icon: 16,
  every: 999,
  history: 5000,
  tasks: 2000,
} as const;

export const DEFAULT_ICON = '🔧';

export function emptyData(): HomeData {
  return { app: APP_ID, version: DATA_VERSION, tasks: [] };
}

export function newId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, LIMITS.name);
}

export function isValidLink(link: string): boolean {
  if (link === '') return true;
  if (link.length > LIMITS.link) return false;
  try {
    const url = new URL(link);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Turns user input like "example.com/filter" into a usable link; null when it can't be one. */
export function normalizeLink(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return isValidLink(candidate) ? candidate : null;
}

export function isValidEvery(every: unknown): every is number {
  return typeof every === 'number' && Number.isInteger(every) && every >= 1 && every <= LIMITS.every;
}

/** Most recent completion date, or null if the task has never been done. */
export function lastDoneDate(task: Pick<Task, 'history'>): string | null {
  let latest: string | null = null;
  for (const entry of task.history) if (latest === null || entry.date > latest) latest = entry.date;
  return latest;
}

/** History, newest first. */
export function sortedHistory(task: Pick<Task, 'history'>): Completion[] {
  return [...task.history].sort((a, b) => b.date.localeCompare(a.date));
}

export interface TaskDraft {
  name: string;
  icon: string;
  every: number;
  unit: Unit;
  notes?: string;
  link?: string;
  starterId?: string;
}

/** "unknown" means the user isn't sure or never did it: the task starts out due today. */
export type LastDone = { kind: 'unknown' } | { kind: 'date'; date: string };

export function createTask(draft: TaskDraft, lastDone: LastDone, today: string, now: Date = new Date()): Task {
  const stamp = now.toISOString();
  const task: Task = {
    id: newId(),
    name: cleanName(draft.name),
    icon: draft.icon || DEFAULT_ICON,
    every: isValidEvery(draft.every) ? draft.every : 1,
    unit: draft.unit,
    notes: (draft.notes ?? '').slice(0, LIMITS.notes),
    link: draft.link ?? '',
    history: [],
    createdAt: stamp,
    updatedAt: stamp,
  };
  if (draft.starterId) task.starterId = draft.starterId;
  if (lastDone.kind === 'date' && isDateString(lastDone.date)) {
    task.history = [{ id: newId(), date: lastDone.date > today ? today : lastDone.date }];
  } else {
    task.dueDate = today;
  }
  return task;
}

/** Records a completion. A completion at least as recent as the last one restarts the schedule. */
export function completeTask(task: Task, date: string, now: Date = new Date(), note?: string): Task {
  const latest = lastDoneDate(task);
  const entry: Completion = { id: newId(), date };
  const trimmed = note?.trim();
  if (trimmed) entry.note = trimmed.slice(0, LIMITS.note);
  const next: Task = { ...task, history: [entry, ...task.history], updatedAt: now.toISOString() };
  if (latest === null || date >= latest) delete next.dueDate;
  return next;
}

export function removeCompletion(task: Task, completionId: string, now: Date = new Date()): Task {
  return { ...task, history: task.history.filter((entry) => entry.id !== completionId), updatedAt: now.toISOString() };
}

export function setDueDate(task: Task, date: string, now: Date = new Date()): Task {
  return { ...task, dueDate: date, updatedAt: now.toISOString() };
}

export interface TaskChanges {
  name?: string;
  icon?: string;
  every?: number;
  unit?: Unit;
  notes?: string;
  link?: string;
  /** A date pins the next due date; null removes a pinned date. */
  dueDate?: string | null;
}

export function updateTask(task: Task, changes: TaskChanges, now: Date = new Date()): Task {
  const next: Task = { ...task, updatedAt: now.toISOString() };
  if (changes.name !== undefined && cleanName(changes.name)) next.name = cleanName(changes.name);
  if (changes.icon) next.icon = changes.icon;
  if (changes.every !== undefined && isValidEvery(changes.every)) next.every = changes.every;
  if (changes.unit !== undefined) next.unit = changes.unit;
  if (changes.notes !== undefined) next.notes = changes.notes.slice(0, LIMITS.notes);
  if (changes.link !== undefined && isValidLink(changes.link)) next.link = changes.link;
  if (changes.dueDate === null) delete next.dueDate;
  else if (changes.dueDate !== undefined && isDateString(changes.dueDate)) next.dueDate = changes.dueDate;
  return next;
}

// ---------------------------------------------------------------------------
// Validation of stored documents and backup files. Anything unexpected is rejected
// rather than guessed at, so a damaged file can never silently replace good data.

type Raw = Record<string, unknown>;
export const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
export const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 100;
const isStamp = (value: unknown): value is string => typeof value === 'string' && value.length <= 40;

function parseCompletion(raw: unknown): Completion | null {
  if (!isObject(raw) || !isId(raw.id) || !isDateString(raw.date)) return null;
  const entry: Completion = { id: raw.id, date: raw.date };
  if (raw.note !== undefined) {
    if (typeof raw.note !== 'string' || raw.note.length > LIMITS.note) return null;
    if (raw.note) entry.note = raw.note;
  }
  return entry;
}

export function parseTask(raw: unknown): Task | null {
  if (!isObject(raw)) return null;
  const { id, name, icon, every, unit, notes = '', link = '', history = [], dueDate, starterId, createdAt, updatedAt } = raw;
  if (!isId(id) || typeof name !== 'string' || !cleanName(name) || name.length > LIMITS.name) return null;
  if (typeof icon !== 'string' || icon.length === 0 || icon.length > LIMITS.icon) return null;
  if (!isValidEvery(every) || !UNITS.includes(unit as Unit)) return null;
  if (typeof notes !== 'string' || notes.length > LIMITS.notes) return null;
  if (typeof link !== 'string' || !isValidLink(link)) return null;
  if (!Array.isArray(history) || history.length > LIMITS.history) return null;
  const entries: Completion[] = [];
  for (const item of history) {
    const entry = parseCompletion(item);
    if (!entry) return null;
    entries.push(entry);
  }
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) return null;
  if (dueDate !== undefined && dueDate !== null && !isDateString(dueDate)) return null;
  if (starterId !== undefined && !isId(starterId)) return null;
  if (!isStamp(createdAt) || !isStamp(updatedAt)) return null;
  const task: Task = {
    id,
    name: cleanName(name),
    icon,
    every,
    unit: unit as Unit,
    notes,
    link,
    history: entries,
    createdAt,
    updatedAt,
  };
  if (typeof dueDate === 'string') task.dueDate = dueDate;
  if (typeof starterId === 'string') task.starterId = starterId;
  return task;
}

/** Returns a clean copy of a stored document or backup, or null if anything is invalid. */
export function parseData(raw: unknown): HomeData | null {
  if (!isObject(raw) || raw.app !== APP_ID || raw.version !== DATA_VERSION || !Array.isArray(raw.tasks)) return null;
  if (raw.tasks.length > LIMITS.tasks) return null;
  const tasks: Task[] = [];
  for (const item of raw.tasks) {
    const task = parseTask(item);
    if (!task) return null;
    tasks.push(task);
  }
  if (new Set(tasks.map((task) => task.id)).size !== tasks.length) return null;
  return { app: APP_ID, version: DATA_VERSION, tasks };
}
