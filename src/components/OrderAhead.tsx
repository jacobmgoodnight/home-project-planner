import type { ShoppingEntry } from '../lib/shopping.ts';
import { dueLabel } from '../lib/schedule.ts';
import { ExternalIcon } from './Icons.tsx';

interface OrderAheadProps {
  entries: ShoppingEntry[];
  today: string;
  onGotIt(taskId: string): void;
  onOpen(taskId: string): void;
}

/** Supplies to buy before upcoming jobs, shown while there's still time for delivery. */
export function OrderAhead({ entries, today, onGotIt, onOpen }: OrderAheadProps) {
  if (!entries.length) return null;
  return (
    <section className="task-section order-ahead" aria-labelledby="order-ahead">
      <h2 className="section-label" id="order-ahead">
        Order ahead <span className="count">{entries.length}</span>
      </h2>
      <ul className="order-list">
        {entries.map(({ task, due, days }) => (
          <li key={task.id} className="order-row">
            <button type="button" className="order-main" onClick={() => onOpen(task.id)}>
              <span className="order-icon" aria-hidden="true">📦</span>
              <span className="task-text">
                <span className="task-name">{task.supply}</span>
                <span className="task-meta">
                  {task.name} · {dueLabel({ days, due }, today).replace(/^Due /, 'due ').replace(/^In /, 'in ')}
                </span>
              </span>
            </button>
            <div className="order-actions">
              {task.link ? (
                <a className="button small ghost" href={task.link} target="_blank" rel="noopener noreferrer" aria-label={`Buy ${task.supply}`}>
                  <ExternalIcon /> Buy
                </a>
              ) : null}
              <button type="button" className="button small secondary" onClick={() => onGotIt(task.id)}>
                Got it
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
