import { APP_ID, DATA_VERSION, isObject, parseData } from './model.ts';
import type { HomeData } from './model.ts';

export const MAX_BACKUP_BYTES = 60 * 1024 * 1024;

export type DataFile =
  | { kind: 'backup'; data: HomeData }
  | { kind: 'invalid'; reason: string };

/** Works out whether a parsed JSON file is a usable backup from this app. */
export function classifyDataFile(raw: unknown): DataFile {
  if (isObject(raw) && raw.app === APP_ID) {
    if (typeof raw.version === 'number' && raw.version > DATA_VERSION) {
      return { kind: 'invalid', reason: 'This backup was made by a newer version of the app. Update the app, then try again.' };
    }
    const data = parseData(raw);
    return data ? { kind: 'backup', data } : { kind: 'invalid', reason: 'This backup file is damaged or incomplete, so nothing was changed.' };
  }
  return { kind: 'invalid', reason: 'This file isn’t a Home Project Planner backup.' };
}

export function parseDataFileText(source: string): DataFile {
  let raw: unknown;
  try {
    raw = JSON.parse(source);
  } catch {
    return { kind: 'invalid', reason: 'This file isn’t valid JSON, so nothing was changed.' };
  }
  return classifyDataFile(raw);
}

export function backupJson(data: HomeData, now: Date = new Date()): string {
  return JSON.stringify(
    { app: data.app, version: data.version, exportedAt: now.toISOString(), tasks: data.tasks, items: data.items, profile: data.profile },
    null,
    2,
  );
}

export function backupFileName(today: string): string {
  return `home-project-planner-backup-${today}.json`;
}
