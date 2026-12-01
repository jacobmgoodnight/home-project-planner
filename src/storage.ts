/**
 * Browser persistence. The rebuilt app keeps its data in its own IndexedDB database and
 * only ever *reads* the original app's database, so switching versions can't damage it.
 */
import { parseData } from './lib/model.ts';
import type { HomeData } from './lib/model.ts';

const DB_NAME = 'home-project-planner-v2';
const STORE = 'app';
const KEY = 'data';

/** Written by the original app (snapshot versions 1–3). Read-only from here. */
const LEGACY_DB_NAME = 'home-project-planner-v1';
const LEGACY_STORE = 'snapshots';
const LEGACY_KEY = 'main';

let connection: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('This browser can’t store data offline.'));
        return;
      }
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          connection = null;
        };
        db.onclose = () => {
          connection = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error ?? new Error('Could not open storage.'));
      request.onblocked = () => reject(new Error('Storage is busy in another tab. Close other copies of the app and reload.'));
    });
    connection.catch(() => {
      connection = null;
    });
  }
  return connection;
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const attempt = async () => {
    const db = await openDb();
    return new Promise<T>((resolve, reject) => {
      const tx = mode === 'readwrite' ? db.transaction(STORE, mode, { durability: 'strict' }) : db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error ?? request.error ?? new Error('Storage failed.'));
      tx.onabort = () => reject(tx.error ?? new Error('Storage was interrupted.'));
    });
  };
  try {
    return await attempt();
  } catch {
    // Browsers occasionally drop idle connections (notably Safari); reconnect once.
    connection = null;
    return attempt();
  }
}

export type StoredData = { kind: 'empty' } | { kind: 'ok'; data: HomeData } | { kind: 'unreadable'; raw: unknown };

export async function loadData(): Promise<StoredData> {
  const raw = await run<unknown>('readonly', (store) => store.get(KEY));
  if (raw === undefined || raw === null) return { kind: 'empty' };
  const data = parseData(raw);
  return data ? { kind: 'ok', data } : { kind: 'unreadable', raw };
}

export async function saveData(data: HomeData): Promise<void> {
  await run('readwrite', (store) => store.put(data, KEY));
}

/** Opens a database only if it already exists — never creates an empty one. */
function openExisting(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(name);
    } catch {
      resolve(null);
      return;
    }
    let creating = false;
    request.onupgradeneeded = () => {
      creating = true;
      request.transaction?.abort();
    };
    request.onsuccess = () => {
      if (creating) {
        request.result.close();
        resolve(null);
      } else resolve(request.result);
    };
    request.onerror = (event) => {
      event.preventDefault();
      resolve(null);
    };
    request.onblocked = () => resolve(null);
  });
}

/** The original app's saved snapshot on this device, if there is one. */
export async function readLegacySnapshot(): Promise<unknown> {
  if (typeof indexedDB === 'undefined') return null;
  if (typeof indexedDB.databases === 'function') {
    try {
      const databases = await indexedDB.databases();
      if (!databases.some((db) => db.name === LEGACY_DB_NAME)) return null;
    } catch {
      // Fall through to the non-creating open below.
    }
  }
  const db = await openExisting(LEGACY_DB_NAME);
  if (!db) return null;
  try {
    if (!db.objectStoreNames.contains(LEGACY_STORE)) return null;
    return await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(LEGACY_STORE, 'readonly');
      const request = tx.objectStore(LEGACY_STORE).get(LEGACY_KEY);
      tx.oncomplete = () => resolve(request.result ?? null);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

/** Small per-device preferences (never task data). Namespaced because the origin is shared. */
const PREF_PREFIX = 'home-project-planner:';

export function readPref(name: string): string | null {
  try {
    return localStorage.getItem(PREF_PREFIX + name);
  } catch {
    return null;
  }
}

export function writePref(name: string, value: string): void {
  try {
    localStorage.setItem(PREF_PREFIX + name, value);
  } catch {
    // Preferences are optional conveniences.
  }
}

export function downloadFile(fileName: string, contents: string): void {
  const blob = new Blob([contents], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
