import { useState } from 'react';
import { formatMoney } from '../lib/costs.ts';
import type { Task } from '../lib/model.ts';
import { onTimePercent, yearReview } from '../lib/review.ts';
import { Sheet } from './Sheet.tsx';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

interface YearSheetProps {
  tasks: readonly Task[];
  today: string;
  onClose(): void;
  onCosts(): void;
}

/** A look back at the year: what got done, how punctually, and what it cost. */
export function YearSheet({ tasks, today, onClose, onCosts }: YearSheetProps) {
  const thisYear = Number(today.slice(0, 4));
  const years = [...new Set([thisYear, ...tasks.flatMap((task) => task.history.map((entry) => Number(entry.date.slice(0, 4))))])]
    .sort((a, b) => b - a)
    .slice(0, 6);
  const [year, setYear] = useState(thisYear);
  const review = yearReview(tasks, year);
  const percent = onTimePercent(review);

  return (
    <Sheet title="Your year" onClose={onClose}>
      {years.length > 1 ? (
        <div className="chips" role="group" aria-label="Year">
          {years.map((y) => (
            <button key={y} type="button" className="chip" aria-pressed={y === year} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>
      ) : null}
      {review.completions === 0 ? (
        <p className="muted year-empty">Nothing logged in {year} yet. Every job you mark done shows up here.</p>
      ) : (
        <>
          <p className="year-headline">
            <span className="cost-amount">{review.completions}</span>
            <span className="muted">
              {review.completions === 1 ? 'job' : 'jobs'} done in {year}
              {review.jobs > 1 ? `, across ${review.jobs} different tasks` : ''}
            </span>
          </p>
          <dl className="stat-grid">
            <div className="stat">
              <dt>On time</dt>
              <dd>{percent === null ? '—' : `${percent}%`}</dd>
              <span className="muted">{percent === null ? 'Needs two of the same job' : `${review.onTime} of ${review.onTime + review.late}, within a week of due`}</span>
            </div>
            <div className="stat">
              <dt>Spent</dt>
              <dd>{formatMoney(review.spentCents)}</dd>
              <button type="button" className="link-button" onClick={onCosts}>See costs</button>
            </div>
            {review.suppliesUsed ? (
              <div className="stat">
                <dt>Supplies used</dt>
                <dd>{review.suppliesUsed}</dd>
                <span className="muted">filters, cartridges and the like</span>
              </div>
            ) : null}
            {review.busiestMonth ? (
              <div className="stat">
                <dt>Busiest month</dt>
                <dd>{MONTHS[review.busiestMonth.month - 1]}</dd>
                <span className="muted">{review.busiestMonth.count} done</span>
              </div>
            ) : null}
          </dl>
          {review.top ? (
            <p className="year-top">
              <span aria-hidden="true">{review.top.task.icon}</span> Most done: <strong>{review.top.task.name}</strong> ({review.top.count}×)
            </p>
          ) : null}
        </>
      )}
    </Sheet>
  );
}
