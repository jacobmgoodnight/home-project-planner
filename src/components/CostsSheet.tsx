import { useState } from 'react';
import { costsForYear, formatMoney, yearsWithCosts } from '../lib/costs.ts';
import type { Task } from '../lib/model.ts';
import { Sheet } from './Sheet.tsx';

interface CostsSheetProps {
  tasks: readonly Task[];
  today: string;
  onClose(): void;
}

/** What upkeep cost, by year and job, from costs logged on completions. */
export function CostsSheet({ tasks, today, onClose }: CostsSheetProps) {
  const thisYear = Number(today.slice(0, 4));
  const years = [...new Set([thisYear, ...yearsWithCosts(tasks)])].sort((a, b) => b - a);
  const [year, setYear] = useState(thisYear);
  const summary = costsForYear(tasks, year);
  const max = summary.byTask[0]?.cents ?? 0;

  return (
    <Sheet title="Costs" onClose={onClose}>
      {years.length > 1 ? (
        <div className="chips" role="group" aria-label="Year">
          {years.map((y) => (
            <button key={y} type="button" className="chip" aria-pressed={y === year} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>
      ) : null}
      <p className="cost-total">
        <span className="cost-amount">{formatMoney(summary.totalCents)}</span>
        <span className="muted">spent on upkeep in {year}</span>
      </p>
      {summary.byTask.length ? (
        <ul className="cost-list">
          {summary.byTask.map((row) => (
            <li key={row.task.id}>
              <div className="cost-row">
                <span className="cost-name">
                  <span aria-hidden="true">{row.task.icon}</span> {row.task.name}
                </span>
                <span className="cost-value">{formatMoney(row.cents)}</span>
              </div>
              <div className="cost-bar" aria-hidden="true">
                <span style={{ width: `${max ? Math.max(4, (row.cents / max) * 100) : 0}%` }} />
              </div>
              <span className="muted cost-count">
                {row.count} time{row.count === 1 ? '' : 's'}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No costs logged for {year}. Open a job and use “Log details” to add what you spent.</p>
      )}
    </Sheet>
  );
}
