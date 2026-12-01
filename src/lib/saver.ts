/**
 * Serializes whole-document saves. Only the newest document is ever written next, and
 * "saved" is reported only once the newest document is safely stored.
 */
export type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved' }
  | { kind: 'error'; message: string };

export interface Saver<T> {
  save(value: T): void;
  /** Re-attempts the last failed save. */
  retry(): void;
  /** True while a change is not yet safely stored. */
  hasUnsavedChanges(): boolean;
}

export function createSaver<T>(write: (value: T) => Promise<void>, onStatus: (status: SaveStatus) => void): Saver<T> {
  let pending: { value: T } | null = null;
  let failed: { value: T } | null = null;
  let running = false;

  async function pump() {
    if (running) return;
    running = true;
    while (pending) {
      const current = pending;
      pending = null;
      try {
        await write(current.value);
        if (!pending) {
          failed = null;
          onStatus({ kind: 'saved' });
        }
      } catch (error) {
        if (!pending) {
          failed = current;
          onStatus({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
        }
      }
    }
    running = false;
  }

  function save(value: T) {
    pending = { value };
    onStatus({ kind: 'saving' });
    void pump();
  }

  return {
    save,
    retry() {
      if (failed && !pending) save(failed.value);
    },
    hasUnsavedChanges() {
      return running || pending !== null || failed !== null;
    },
  };
}
