/**
 * Reads data written by the original Home Project Planner (snapshot versions 1–3)
 * and converts its maintenance routines into tasks. The original data is never modified.
 */
import { isDateString } from './dates.ts';
import { LIMITS, cleanName, isId, isObject, isValidLink, newId } from './model.ts';
import type { Completion, Task, Unit } from './model.ts';

type Raw = Record<string, unknown>;

export function isLegacySnapshot(raw: unknown): raw is Raw {
  return isObject(raw) && (raw.version === 1 || raw.version === 2 || raw.version === 3) && Array.isArray(raw.maintenance);
}

export interface LegacyConversion {
  tasks: Task[];
  /** Names of routines tracked only by hours or miles, which aren't supported yet. */
  usageOnly: string[];
  unreadable: number;
  alreadyImported: number;
  projects: number;
  equipment: number;
  /** The original app's sample workspace rather than real data. */
  demo: boolean;
}

const STARTER_FOR_TEMPLATE: Record<string, string> = {
  'hvac-filter': 'air-filter',
  'fridge-water': 'fridge-water-filter',
  smoke: 'smoke-alarms',
  dryer: 'dryer-vent',
  dishwasher: 'dishwasher-filter',
  gutters: 'gutters',
  freeze: 'outdoor-faucets',
  'hvac-service': 'hvac-service',
  'water-heater': 'water-heater',
  sump: 'sump-pump',
  'garage-door': 'garage-door',
  'whole-water': 'whole-house-filter',
};

const ICON_RULES: Array<[RegExp, string]> = [
  [/air filter|hvac filter|furnace filter|hvac-filter/, '🌬️'],
  [/smoke|carbon|\bco\b/, '🚨'],
  [/shower/, '🚿'],
  [/water heater|water-heater/, '🚿'],
  [/water filter|fridge-water|whole-water|drinking/, '💧'],
  [/dryer/, '🧺'],
  [/dishwasher/, '🍽️'],
  [/gutter|leaf|leaves/, '🍂'],
  [/freeze|winter|frost/, '❄️'],
  [/sump/, '💦'],
  [/garage/, '🚪'],
  [/hvac|furnace|heating|cooling|a\/c|air condition|humidifier/, '🌡️'],
  [/leak|pipe|plumb|faucet|sink|hose/, '🚰'],
  [/light|holiday|power|cord|outlet/, '💡'],
  [/projector|electronic|computer/, '🔌'],
  [/fridge|refrigerator|freezer/, '🧊'],
  [/car\b|vehicle|oil change|tire/, '🚗'],
  [/lawn|mower|garden|yard/, '🌱'],
  [/roof|siding|window|door|seal|caulk|deck|railing|step|screen/, '🏠'],
];

export function guessIcon(text: string): string {
  const lower = text.toLowerCase();
  for (const [pattern, icon] of ICON_RULES) if (pattern.test(lower)) return icon;
  return '🔧';
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

function legacyInterval(item: Raw): { every: number; unit: Unit } | null {
  const months = item.intervalMonths;
  if (typeof months === 'number' && Number.isInteger(months) && months > 0) {
    if (months % 12 === 0) return { every: Math.min(LIMITS.every, months / 12), unit: 'year' };
    return { every: Math.min(LIMITS.every, months), unit: 'month' };
  }
  const rawDays = item.intervalDays;
  if (typeof rawDays === 'number' && Number.isFinite(rawDays) && rawDays > 0) {
    const days = Math.max(1, Math.round(rawDays));
    if (days % 365 === 0) return { every: Math.min(LIMITS.every, days / 365), unit: 'year' };
    if (days % 7 === 0) return { every: Math.min(LIMITS.every, days / 7), unit: 'week' };
    if (days <= LIMITS.every) return { every: days, unit: 'day' };
    return { every: Math.min(LIMITS.every, Math.round(days / 30.44)), unit: 'month' };
  }
  return null;
}

const usd = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

function legacyCompletionNote(entry: Raw): string | undefined {
  const parts: string[] = [];
  if (typeof entry.costCents === 'number' && Number.isSafeInteger(entry.costCents) && entry.costCents > 0) {
    parts.push(`Cost ${usd(entry.costCents)}`);
  }
  if (typeof entry.hours === 'number' && Number.isFinite(entry.hours) && entry.hours > 0) {
    parts.push(`Meter reading ${entry.hours}`);
  }
  const note = text(entry.notes);
  if (note) parts.push(note);
  const joined = parts.join(' · ').slice(0, LIMITS.note);
  return joined || undefined;
}

function legacyNotes(item: Raw, equipment: Raw | undefined): string {
  const lines: string[] = [];
  const notes = text(item.notes);
  if (notes) lines.push(notes);
  const asset = text(item.asset);
  if (asset) lines.push(`Equipment: ${asset}`);
  if (equipment) {
    const name = text(equipment.name);
    const make = [text(equipment.manufacturer), text(equipment.model)].filter(Boolean).join(' ');
    const label = [name, make].filter(Boolean).join(' — ');
    if (label && label !== asset) lines.push(`Linked equipment: ${label}`);
  }
  const model = text(item.modelNumber);
  if (model) lines.push(`Model: ${model}`);
  const supplies = Array.isArray(item.supplies) ? item.supplies.filter(isObject) : [];
  for (const supply of supplies) {
    const bits = [
      text(supply.name),
      text(supply.size) && `size ${text(supply.size)}`,
      text(supply.partNumber) && `part ${text(supply.partNumber)}`,
      text(supply.store) && `from ${text(supply.store)}`,
    ].filter(Boolean);
    if (bits.length) lines.push(`Part: ${bits.join(', ')}`);
  }
  return lines.join('\n').slice(0, LIMITS.notes);
}

function legacyLink(item: Raw): string {
  const supplies = Array.isArray(item.supplies) ? item.supplies.filter(isObject) : [];
  for (const supply of supplies) {
    const url = text(supply.url);
    if (url && /^https?:\/\//i.test(url) && isValidLink(url)) return url;
  }
  return '';
}

/**
 * Converts the original app's maintenance routines into tasks.
 * Routines whose IDs already exist in `existing` are skipped, so running it twice is safe.
 */
export function convertLegacy(raw: Raw, existing: readonly Task[], today: string, now: Date = new Date()): LegacyConversion {
  const result: LegacyConversion = {
    tasks: [],
    usageOnly: [],
    unreadable: 0,
    alreadyImported: 0,
    projects: Array.isArray(raw.projects) ? raw.projects.length : 0,
    equipment: Array.isArray(raw.equipment) ? raw.equipment.length : 0,
    demo: raw.demo === true,
  };
  const usedIds = new Set(existing.map((task) => task.id));
  const equipmentById = new Map<string, Raw>();
  if (Array.isArray(raw.equipment)) {
    for (const item of raw.equipment) if (isObject(item) && isId(item.id)) equipmentById.set(item.id, item);
  }
  const stamp = now.toISOString();
  const maintenance = Array.isArray(raw.maintenance) ? raw.maintenance : [];

  for (const item of maintenance) {
    if (!isObject(item)) {
      result.unreadable++;
      continue;
    }
    const name = cleanName(text(item.title)) || cleanName(text(item.asset)) || 'Untitled task';
    if (isId(item.id) && usedIds.has(item.id)) {
      result.alreadyImported++;
      continue;
    }
    const interval = legacyInterval(item);
    if (!interval) {
      result.usageOnly.push(name);
      continue;
    }
    const entries = Array.isArray(item.entries) ? item.entries.filter(isObject) : [];
    const history: Completion[] = [];
    const entryIds = new Set<string>();
    for (const entry of entries) {
      if (!isDateString(entry.date) || entry.date > today) continue;
      const id = isId(entry.id) && !entryIds.has(entry.id) ? entry.id : newId();
      entryIds.add(id);
      const completion: Completion = { id, date: entry.date };
      const note = legacyCompletionNote(entry);
      if (note) completion.note = note;
      history.push(completion);
      if (history.length >= LIMITS.history) break;
    }
    const id = isId(item.id) ? item.id : newId();
    usedIds.add(id);
    const templateKey = text(item.templateKey);
    const task: Task = {
      id,
      name,
      icon: guessIcon(`${templateKey} ${name} ${text(item.asset)}`),
      every: interval.every,
      unit: interval.unit,
      notes: legacyNotes(item, isId(item.equipmentId) ? equipmentById.get(item.equipmentId) : undefined),
      link: legacyLink(item),
      history,
      createdAt: stamp,
      updatedAt: stamp,
    };
    if (history.length === 0) task.dueDate = isDateString(item.firstDueDate) ? item.firstDueDate : today;
    const starterId = STARTER_FOR_TEMPLATE[templateKey];
    if (starterId) task.starterId = starterId;
    result.tasks.push(task);
  }
  return result;
}
