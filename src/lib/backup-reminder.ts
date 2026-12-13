/** When to nudge for a backup: data lives only on this device, so a lost phone loses it. */
import { daysBetween } from './dates.ts';
import type { Task } from './model.ts';

export const BACKUP_EVERY_DAYS = 30;
/** Wait this long after the first job is added before the very first nudge. */
export const FIRST_BACKUP_AFTER_DAYS = 7;
export const SNOOZE_DAYS = 7;

export interface BackupState {
  /** YYYY-MM-DD of the last backup made on this device. */
  last: string | null;
  /** YYYY-MM-DD until which the nudge is snoozed. */
  snoozedUntil: string | null;
}

export function shouldNudgeBackup(tasks: readonly Pick<Task, 'createdAt'>[], state: BackupState, today: string): boolean {
  if (!tasks.length) return false;
  if (state.snoozedUntil && state.snoozedUntil > today) return false;
  if (state.last) return daysBetween(state.last, today) >= BACKUP_EVERY_DAYS;
  const first = tasks.reduce((min, task) => (task.createdAt < min ? task.createdAt : min), tasks[0].createdAt).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(first) && daysBetween(first, today) >= FIRST_BACKUP_AFTER_DAYS;
}
