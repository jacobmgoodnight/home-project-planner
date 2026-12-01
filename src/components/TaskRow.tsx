import { useEffect, useRef, useState } from 'react';
import { dueLabel, frequencyLabel } from '../lib/schedule.ts';
import type { TaskView } from '../lib/schedule.ts';
import { CheckIcon } from './Icons.tsx';

export function statusTone(days: number): 'overdue' | 'today' | 'soon' | 'later' {
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  if (days <= 7) return 'soon';
  return 'later';
}

interface TaskRowProps {
  view: TaskView;
  today: string;
  onOpen(): void;
  onDone(): void;
  /** Removes today's completion (the check works like a toggle on the day it was done). */
  onUndoToday(): void;
}

export function TaskRow({ view, today, onOpen, onDone, onUndoToday }: TaskRowProps) {
  const { task, days } = view;
  const [checking, setChecking] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const doneToday = view.last === today;

  function check() {
    if (checking) return;
    if (doneToday) {
      onUndoToday();
      return;
    }
    setChecking(true);
    // A short beat so the tick registers before the task moves to its new place.
    timer.current = window.setTimeout(() => {
      onDone();
      setChecking(false);
    }, 320);
  }

  return (
    <li className={`task-row tone-${statusTone(days)}${checking ? ' is-checking' : ''}${doneToday ? ' is-done-today' : ''}`}>
      <button type="button" className="task-main" onClick={onOpen}>
        <span className="task-icon" aria-hidden="true">{task.icon}</span>
        <span className="task-text">
          <span className="task-name">{task.name}</span>
          <span className="task-meta">
            <span className="task-status">{doneToday && days > 0 ? 'Done today' : dueLabel(view, today)}</span>
            <span className="task-frequency"> · {frequencyLabel(task.every, task.unit)}</span>
          </span>
        </span>
      </button>
      <button
        type="button"
        className="check-button"
        aria-label={`Mark “${task.name}” done today`}
        aria-pressed={doneToday || checking}
        onClick={check}
      >
        <CheckIcon width={22} height={22} strokeWidth={2.6} />
      </button>
    </li>
  );
}
