/** "Order ahead": supplies to buy for jobs coming up soon when no spare is on hand. */
import type { Task } from './model.ts';
import { viewTask } from './schedule.ts';

/** How far ahead to start reminding, so there's time for delivery. */
export const ORDER_AHEAD_DAYS = 21;

export interface ShoppingEntry {
  task: Task;
  due: string;
  days: number;
}

export function shoppingList(tasks: readonly Task[], today: string): ShoppingEntry[] {
  return tasks
    .filter((task) => task.supply && (task.spares ?? 0) === 0)
    .map((task) => {
      const { due, days } = viewTask(task, today);
      return { task, due, days };
    })
    .filter((entry) => entry.days <= ORDER_AHEAD_DAYS)
    .sort((a, b) => a.days - b.days || a.task.name.localeCompare(b.task.name));
}
