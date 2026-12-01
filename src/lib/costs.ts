/** Spending recorded on completions, by year. */
import { LIMITS } from './model.ts';
import type { Task } from './model.ts';

export interface TaskCost {
  task: Task;
  cents: number;
  count: number;
}

export interface YearCosts {
  year: number;
  totalCents: number;
  byTask: TaskCost[];
}

export function costsForYear(tasks: readonly Task[], year: number): YearCosts {
  const prefix = `${year}-`;
  const byTask: TaskCost[] = [];
  for (const task of tasks) {
    let cents = 0;
    let count = 0;
    for (const entry of task.history) {
      if (entry.costCents && entry.date.startsWith(prefix)) {
        cents += entry.costCents;
        count++;
      }
    }
    if (count) byTask.push({ task, cents, count });
  }
  byTask.sort((a, b) => b.cents - a.cents || a.task.name.localeCompare(b.task.name));
  return { year, totalCents: byTask.reduce((sum, row) => sum + row.cents, 0), byTask };
}

/** Years that have any recorded cost, newest first. */
export function yearsWithCosts(tasks: readonly Task[]): number[] {
  const years = new Set<number>();
  for (const task of tasks) for (const entry of task.history) if (entry.costCents) years.add(Number(entry.date.slice(0, 4)));
  return [...years].sort((a, b) => b - a);
}

export function formatMoney(cents: number, locale?: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
}

/** Reads "$24", "24.5" or "1,200.00" as cents; '' is no cost; null when it isn't an amount. */
export function parseMoney(input: string): number | null | undefined {
  const cleaned = input.trim().replace(/[$,\s]/g, '');
  if (!cleaned) return undefined;
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const cents = Math.round(Number(cleaned) * 100);
  return cents <= LIMITS.costCents ? cents : null;
}
