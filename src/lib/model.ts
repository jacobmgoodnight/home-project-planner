import { isDateString } from './dates.ts';

/** Marks files and stored documents written by this app. */
export const APP_ID = 'home-project-planner';
/**
 * Versions 1–3 were the original app's format (not read by this app). 4 was the first
 * rebuilt format; 5 added home info, supplies, costs, fixed schedules and the home
 * profile; 6 added the ZIP code and hardiness zone to the profile; 7 adds areas and
 * checklist steps to tasks and photos to home info.
 */
export const DATA_VERSION = 7;

export const UNITS = ['day', 'week', 'month', 'year'] as const;
export type Unit = (typeof UNITS)[number];

export interface Completion {
  id: string;
  /** Local calendar date (YYYY-MM-DD) the task was done. */
  date: string;
  note?: string;
  /** What it cost, in whole cents. */
  costCents?: number;
}

/** Things a home may have; used to suggest the right jobs. */
export const FEATURES = ['lawn', 'gutters', 'garage', 'fireplace', 'pool', 'sump', 'softener', 'septic', 'well'] as const;
export type Feature = (typeof FEATURES)[number];
export const GRASS_TYPES = ['cool', 'warm'] as const;
export type Grass = (typeof GRASS_TYPES)[number];

export interface HomeProfile {
  features: Feature[];
  /** Lawn grass type, which decides the lawn feeding plan. */
  grass?: Grass;
  /** 5-digit US ZIP code, kept only on this device; used to time the lawn plan. */
  zip?: string;
  /** USDA hardiness zone for that ZIP, e.g. "6b". */
  zone?: string;
}

/** A compressed photo kept inside the document, e.g. of a model/serial label. */
export interface Photo {
  id: string;
  /** data:image/jpeg;base64,… (or png/webp) */
  dataUrl: string;
  /** YYYY-MM-DD it was added. */
  date: string;
}

/** One item of a job's checklist. */
export interface Step {
  id: string;
  text: string;
}

/** Something in the home worth keeping details about: an appliance, a system, paint colors. */
export interface HomeItem {
  id: string;
  name: string;
  icon: string;
  model: string;
  serial: string;
  /** YYYY-MM-DD */
  warrantyUntil?: string;
  /** Manual or product page. */
  link: string;
  notes: string;
  photos?: Photo[];
  createdAt: string;
  updatedAt: string;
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
  /**
   * When set, the task keeps fixed dates (this date plus whole intervals) instead of
   * counting from the last completion — for seasonal jobs like lawn feeding.
   */
  anchorDate?: string;
  /** What to buy for it, e.g. "16×25×1 MERV 8 filter". */
  supply?: string;
  /** Spares on hand; used up one per completion. Undefined when not tracked. */
  spares?: number;
  /** The home item this job is for. */
  itemId?: string;
  /** Where in the home, e.g. "Kitchen & laundry". Defaults to the suggestion's group. */
  area?: string;
  /** Checklist, e.g. for a seasonal "Fall prep" job. */
  steps?: Step[];
  /** Steps ticked off in the current round; cleared when the job is done. */
  stepsDone?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface HomeData {
  app: typeof APP_ID;
  version: typeof DATA_VERSION;
  tasks: Task[];
  items: HomeItem[];
  profile?: HomeProfile;
}

export const LIMITS = {
  name: 120,
  notes: 5000,
  note: 1000,
  link: 2000,
  icon: 16,
  every: 999,
  history: 5000,
  steps: 40,
  photos: 6,
  photoChars: 900_000,
  tasks: 2000,
  items: 1000,
  short: 200,
  spares: 999,
  costCents: 100_000_000,
} as const;

export const DEFAULT_ICON = '🔧';

export function emptyData(): HomeData {
  return { app: APP_ID, version: DATA_VERSION, tasks: [], items: [] };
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
  /** Fixed schedule starting on this date (see Task.anchorDate). */
  anchorDate?: string;
  supply?: string;
  spares?: number;
  itemId?: string;
  area?: string;
  steps?: string[];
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
  const supply = draft.supply?.trim();
  if (supply) task.supply = supply.slice(0, LIMITS.short);
  if (isValidSpares(draft.spares)) task.spares = draft.spares;
  if (draft.itemId) task.itemId = draft.itemId;
  const area = draft.area?.trim();
  if (area) task.area = area.slice(0, LIMITS.short);
  const steps = makeSteps(draft.steps ?? []);
  if (steps.length) task.steps = steps;
  if (draft.anchorDate && isDateString(draft.anchorDate)) {
    // Fixed schedule: the first due date is the anchor itself.
    task.anchorDate = draft.anchorDate;
    if (lastDone.kind === 'date' && isDateString(lastDone.date) && lastDone.date <= today) {
      task.history = [{ id: newId(), date: lastDone.date }];
    }
  } else if (lastDone.kind === 'date' && isDateString(lastDone.date)) {
    task.history = [{ id: newId(), date: lastDone.date > today ? today : lastDone.date }];
  } else {
    task.dueDate = today;
  }
  return task;
}

export function isValidSpares(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= LIMITS.spares;
}

export function isValidCost(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= LIMITS.costCents;
}

export interface CompletionDetails {
  note?: string;
  costCents?: number;
}

/**
 * Records a completion. A completion at least as recent as the last one restarts the
 * schedule, and a tracked spare is used up.
 */
export function completeTask(task: Task, date: string, now: Date = new Date(), details: CompletionDetails = {}): Task {
  const latest = lastDoneDate(task);
  const entry: Completion = { id: newId(), date };
  const trimmed = details.note?.trim();
  if (trimmed) entry.note = trimmed.slice(0, LIMITS.note);
  if (isValidCost(details.costCents) && details.costCents > 0) entry.costCents = details.costCents;
  const next: Task = { ...task, history: [entry, ...task.history], updatedAt: now.toISOString() };
  if (latest === null || date >= latest) delete next.dueDate;
  if (next.spares !== undefined && next.spares > 0) next.spares -= 1;
  if (latest === null || date >= latest) delete next.stepsDone;
  return next;
}

export interface CompletionChanges {
  date?: string;
  note?: string;
  /** null removes the cost. */
  costCents?: number | null;
}

/** Corrects a logged completion (date, note or cost). The schedule follows from the history. */
export function updateCompletion(task: Task, completionId: string, changes: CompletionChanges, now: Date = new Date()): Task {
  const history = task.history.map((entry) => {
    if (entry.id !== completionId) return entry;
    const next: Completion = { ...entry };
    if (changes.date !== undefined && isDateString(changes.date)) next.date = changes.date;
    if (changes.note !== undefined) {
      const note = changes.note.trim().slice(0, LIMITS.note);
      if (note) next.note = note;
      else delete next.note;
    }
    if (changes.costCents === null || changes.costCents === 0) delete next.costCents;
    else if (isValidCost(changes.costCents)) next.costCents = changes.costCents;
    return next;
  });
  return { ...task, history, updatedAt: now.toISOString() };
}

/** Builds checklist steps from lines of text, keeping existing IDs for unchanged text. */
export function makeSteps(lines: readonly string[], existing: readonly Step[] = []): Step[] {
  const byText = new Map(existing.map((step) => [step.text, step.id]));
  const steps: Step[] = [];
  for (const line of lines) {
    const text = line.trim().replace(/^[-•*]\s*/, '').slice(0, LIMITS.short);
    if (!text || steps.length >= LIMITS.steps) continue;
    steps.push({ id: byText.get(text) ?? newId(), text });
    byText.delete(text);
  }
  return steps;
}

/** Ticks or unticks one checklist step for the current round. */
export function toggleStep(task: Task, stepId: string, now: Date = new Date()): Task {
  const done = new Set(task.stepsDone ?? []);
  if (done.has(stepId)) done.delete(stepId);
  else done.add(stepId);
  const next: Task = { ...task, updatedAt: now.toISOString() };
  const ids = (task.steps ?? []).map((step) => step.id).filter((id) => done.has(id));
  if (ids.length) next.stepsDone = ids;
  else delete next.stepsDone;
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
  /** A date switches to a fixed schedule from that date; null goes back to counting from the last completion. */
  anchorDate?: string | null;
  /** Empty string removes the supply. */
  supply?: string;
  /** null stops tracking spares. */
  spares?: number | null;
  /** Empty string unlinks the item. */
  itemId?: string;
  /** Empty string clears the area. */
  area?: string;
  /** Lines of text; an empty list removes the checklist. */
  steps?: string[];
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
  if (changes.anchorDate === null) delete next.anchorDate;
  else if (changes.anchorDate !== undefined && isDateString(changes.anchorDate)) {
    if (changes.anchorDate !== task.anchorDate) delete next.dueDate;
    next.anchorDate = changes.anchorDate;
  }
  if (changes.supply !== undefined) {
    const supply = changes.supply.trim().slice(0, LIMITS.short);
    if (supply) next.supply = supply;
    else delete next.supply;
  }
  if (changes.spares === null) delete next.spares;
  else if (isValidSpares(changes.spares)) next.spares = changes.spares;
  if (changes.itemId !== undefined) {
    if (changes.itemId) next.itemId = changes.itemId;
    else delete next.itemId;
  }
  if (changes.area !== undefined) {
    const area = changes.area.trim().slice(0, LIMITS.short);
    if (area) next.area = area;
    else delete next.area;
  }
  if (changes.steps !== undefined) {
    const steps = makeSteps(changes.steps, task.steps);
    if (steps.length) {
      next.steps = steps;
      const ids = new Set(steps.map((step) => step.id));
      const done = (task.stepsDone ?? []).filter((id) => ids.has(id));
      if (done.length) next.stepsDone = done;
      else delete next.stepsDone;
    } else {
      delete next.steps;
      delete next.stepsDone;
    }
  }
  return next;
}

/** Adds bought spares (or sets a count when spares weren't tracked yet). */
export function addSpares(task: Task, count: number, now: Date = new Date()): Task {
  const total = Math.min(LIMITS.spares, Math.max(0, (task.spares ?? 0) + count));
  return { ...task, spares: total, updatedAt: now.toISOString() };
}

export interface ItemDraft {
  name: string;
  icon: string;
  model?: string;
  serial?: string;
  warrantyUntil?: string;
  link?: string;
  notes?: string;
  photos?: Photo[];
}

export function isPhotoDataUrl(value: unknown): value is string {
  return typeof value === 'string' && value.length <= LIMITS.photoChars && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

export function createItem(draft: ItemDraft, now: Date = new Date()): HomeItem {
  const stamp = now.toISOString();
  return applyItemDraft({ id: newId(), name: '', icon: DEFAULT_ITEM_ICON, model: '', serial: '', link: '', notes: '', createdAt: stamp, updatedAt: stamp }, draft, now);
}

export function updateItem(item: HomeItem, draft: ItemDraft, now: Date = new Date()): HomeItem {
  return applyItemDraft(item, draft, now);
}

function applyItemDraft(item: HomeItem, draft: ItemDraft, now: Date): HomeItem {
  const next: HomeItem = {
    ...item,
    name: cleanName(draft.name) || item.name,
    icon: draft.icon || item.icon,
    model: (draft.model ?? item.model).trim().slice(0, LIMITS.short),
    serial: (draft.serial ?? item.serial).trim().slice(0, LIMITS.short),
    link: draft.link !== undefined && isValidLink(draft.link) ? draft.link : item.link,
    notes: (draft.notes ?? item.notes).slice(0, LIMITS.notes),
    updatedAt: now.toISOString(),
  };
  if (draft.warrantyUntil !== undefined) {
    if (isDateString(draft.warrantyUntil)) next.warrantyUntil = draft.warrantyUntil;
    else delete next.warrantyUntil;
  }
  if (draft.photos !== undefined) {
    const photos = draft.photos.filter((photo) => isPhotoDataUrl(photo.dataUrl)).slice(0, LIMITS.photos);
    if (photos.length) next.photos = photos;
    else delete next.photos;
  }
  return next;
}

export const DEFAULT_ITEM_ICON = '🏠';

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
  if (raw.costCents !== undefined) {
    if (!isValidCost(raw.costCents)) return null;
    if (raw.costCents > 0) entry.costCents = raw.costCents;
  }
  return entry;
}

const isShortText = (value: unknown): value is string => typeof value === 'string' && value.length <= LIMITS.short;

export function parseTask(raw: unknown): Task | null {
  if (!isObject(raw)) return null;
  const { id, name, icon, every, unit, notes = '', link = '', history = [], dueDate, starterId, createdAt, updatedAt } = raw;
  const { anchorDate, supply, spares, itemId, area, steps, stepsDone } = raw;
  if (area !== undefined && !isShortText(area)) return null;
  const parsedSteps: Step[] = [];
  if (steps !== undefined) {
    if (!Array.isArray(steps) || steps.length > LIMITS.steps) return null;
    for (const step of steps) {
      if (!isObject(step) || !isId(step.id) || !isShortText(step.text) || !step.text.trim()) return null;
      parsedSteps.push({ id: step.id, text: step.text });
    }
    if (new Set(parsedSteps.map((step) => step.id)).size !== parsedSteps.length) return null;
  }
  if (stepsDone !== undefined && !(Array.isArray(stepsDone) && stepsDone.every(isId))) return null;
  if (anchorDate !== undefined && !isDateString(anchorDate)) return null;
  if (supply !== undefined && !isShortText(supply)) return null;
  if (spares !== undefined && !isValidSpares(spares)) return null;
  if (itemId !== undefined && !isId(itemId)) return null;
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
  if (typeof anchorDate === 'string') task.anchorDate = anchorDate;
  if (typeof supply === 'string' && supply.trim()) task.supply = supply.trim();
  if (typeof spares === 'number') task.spares = spares;
  if (typeof itemId === 'string') task.itemId = itemId;
  if (typeof area === 'string' && area.trim()) task.area = area.trim();
  if (parsedSteps.length) {
    task.steps = parsedSteps;
    const ids = new Set(parsedSteps.map((step) => step.id));
    const done = (stepsDone as string[] | undefined)?.filter((id) => ids.has(id)) ?? [];
    if (done.length) task.stepsDone = done;
  }
  return task;
}

export function parseItem(raw: unknown): HomeItem | null {
  if (!isObject(raw)) return null;
  const { id, name, icon, model = '', serial = '', warrantyUntil, link = '', notes = '', createdAt, updatedAt } = raw;
  if (!isId(id) || typeof name !== 'string' || !cleanName(name) || name.length > LIMITS.name) return null;
  if (typeof icon !== 'string' || icon.length === 0 || icon.length > LIMITS.icon) return null;
  if (!isShortText(model) || !isShortText(serial)) return null;
  if (warrantyUntil !== undefined && !isDateString(warrantyUntil)) return null;
  if (typeof link !== 'string' || !isValidLink(link)) return null;
  if (typeof notes !== 'string' || notes.length > LIMITS.notes) return null;
  if (!isStamp(createdAt) || !isStamp(updatedAt)) return null;
  const item: HomeItem = { id, name: cleanName(name), icon, model, serial, link, notes, createdAt, updatedAt };
  if (typeof warrantyUntil === 'string') item.warrantyUntil = warrantyUntil;
  if (raw.photos !== undefined) {
    if (!Array.isArray(raw.photos) || raw.photos.length > LIMITS.photos) return null;
    const photos: Photo[] = [];
    for (const photo of raw.photos) {
      if (!isObject(photo) || !isId(photo.id) || !isPhotoDataUrl(photo.dataUrl) || !isDateString(photo.date)) return null;
      photos.push({ id: photo.id, dataUrl: photo.dataUrl, date: photo.date });
    }
    if (photos.length) item.photos = photos;
  }
  return item;
}

function parseProfile(raw: unknown): HomeProfile | null {
  if (!isObject(raw) || !Array.isArray(raw.features)) return null;
  if (!raw.features.every((f) => FEATURES.includes(f as Feature))) return null;
  if (raw.grass !== undefined && !GRASS_TYPES.includes(raw.grass as Grass)) return null;
  if (raw.zip !== undefined && !(typeof raw.zip === 'string' && /^\d{5}$/.test(raw.zip))) return null;
  if (raw.zone !== undefined && !(typeof raw.zone === 'string' && /^(1[0-3]|[1-9])[ab]$/.test(raw.zone))) return null;
  const profile: HomeProfile = { features: [...new Set(raw.features as Feature[])] };
  if (raw.grass !== undefined) profile.grass = raw.grass as Grass;
  if (typeof raw.zip === 'string') profile.zip = raw.zip;
  if (typeof raw.zone === 'string') profile.zone = raw.zone;
  return profile;
}

/**
 * Returns a clean copy of a stored document or backup, or null if anything is invalid.
 * Older documents are upgraded: version 4 had no items, profile or new task fields, and
 * version 5 had no ZIP code or zone in the profile, and version 6 had no areas, steps or photos.
 */
export function parseData(raw: unknown): HomeData | null {
  if (!isObject(raw) || raw.app !== APP_ID || ![4, 5, 6, DATA_VERSION].includes(raw.version as number) || !Array.isArray(raw.tasks)) return null;
  if (raw.tasks.length > LIMITS.tasks) return null;
  const tasks: Task[] = [];
  for (const item of raw.tasks) {
    const task = parseTask(item);
    if (!task) return null;
    tasks.push(task);
  }
  if (new Set(tasks.map((task) => task.id)).size !== tasks.length) return null;
  const rawItems = raw.version === 4 ? [] : raw.items;
  if (!Array.isArray(rawItems) || rawItems.length > LIMITS.items) return null;
  const items: HomeItem[] = [];
  for (const entry of rawItems) {
    const item = parseItem(entry);
    if (!item) return null;
    items.push(item);
  }
  if (new Set(items.map((item) => item.id)).size !== items.length) return null;
  // A link to an item that no longer exists is dropped rather than rejected.
  const itemIds = new Set(items.map((item) => item.id));
  for (const task of tasks) if (task.itemId && !itemIds.has(task.itemId)) delete task.itemId;
  const data: HomeData = { app: APP_ID, version: DATA_VERSION, tasks, items };
  if (raw.version !== 4 && raw.profile !== undefined) {
    const profile = parseProfile(raw.profile);
    if (!profile) return null;
    data.profile = profile;
  }
  return data;
}
