/** "Your year": what got done, how punctually, and what it cost. */
import { addDays } from './dates.ts';
import type { Task } from './model.ts';
import { addInterval, nextFixedDate } from './schedule.ts';

/** Done within this many days of the due date still counts as on time. */
export const ON_TIME_GRACE_DAYS = 7;

export interface YearReview {
  year: number;
  completions: number;
  jobs: number;
  onTime: number;
  late: number;
  spentCents: number;
  suppliesUsed: number;
  top?: { task: Task; count: number };
  busiestMonth?: { month: number; count: number };
}

/** When a completion was due, judged from the completion before it. */
function dueAfter(task: Task, previous: string): string {
  return task.anchorDate ? nextFixedDate(task.anchorDate, task.every, task.unit, previous) : addInterval(previous, task.every, task.unit);
}

export function yearReview(tasks: readonly Task[], year: number): YearReview {
  const prefix = `${year}-`;
  const review: YearReview = { year, completions: 0, jobs: 0, onTime: 0, late: 0, spentCents: 0, suppliesUsed: 0 };
  const months = new Array<number>(12).fill(0);
  for (const task of tasks) {
    const dates = task.history.map((entry) => entry.date).sort();
    let count = 0;
    dates.forEach((date, index) => {
      if (!date.startsWith(prefix)) return;
      count++;
      months[Number(date.slice(5, 7)) - 1]++;
      if (index > 0) {
        if (date <= addDays(dueAfter(task, dates[index - 1]), ON_TIME_GRACE_DAYS)) review.onTime++;
        else review.late++;
      }
    });
    for (const entry of task.history) if (entry.date.startsWith(prefix)) review.spentCents += entry.costCents ?? 0;
    if (!count) continue;
    review.completions += count;
    review.jobs++;
    if (task.supply) review.suppliesUsed += count;
    if (!review.top || count > review.top.count) review.top = { task, count };
  }
  const busiest = months.reduce((best, value, index) => (value > months[best] ? index : best), 0);
  if (months[busiest] > 0) review.busiestMonth = { month: busiest + 1, count: months[busiest] };
  return review;
}

/** Share of judged completions done on time, 0–100; null when nothing could be judged. */
export function onTimePercent(review: YearReview): number | null {
  const judged = review.onTime + review.late;
  return judged ? Math.round((review.onTime / judged) * 100) : null;
}
