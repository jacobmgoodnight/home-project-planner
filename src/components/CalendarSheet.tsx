import { useState } from 'react';
import { REMINDER_OPTIONS } from '../lib/calendar.ts';
import type { ReminderTime } from '../lib/calendar.ts';
import type { Task } from '../lib/model.ts';
import { frequencyLabel } from '../lib/schedule.ts';
import { Sheet } from './Sheet.tsx';

interface CalendarSheetProps {
  tasks: readonly Task[];
  reminder: ReminderTime;
  onReminderChange(value: ReminderTime): void;
  onClose(): void;
  onExport(tasks: Task[]): void;
}

/** Choose jobs and an alert time, then download an .ics file for the phone's calendar. */
export function CalendarSheet({ tasks, reminder, onReminderChange, onClose, onExport }: CalendarSheetProps) {
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(tasks.map((task) => task.id)));
  const selected = tasks.filter((task) => chosen.has(task.id));
  const allChosen = selected.length === tasks.length;

  function toggle(id: string) {
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <Sheet
      title="Add to calendar"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="button primary" disabled={selected.length === 0} onClick={() => onExport(selected)}>
            {selected.length === 1 ? 'Add 1 job' : `Add ${selected.length} jobs`}
          </button>
        </>
      }
    >
      <p className="muted">Get reminders from your calendar, even when this app is closed. Each job becomes a repeating event on its next due date.</p>

      <fieldset className="field calendar-field">
        <legend className="field-label">Alert</legend>
        <div className="chips">
          {REMINDER_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className="chip"
              aria-pressed={reminder === option.value}
              onClick={() => onReminderChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="field calendar-field">
        <div className="field-row">
          <span className="field-label">Jobs</span>
          <button
            type="button"
            className="link-button"
            onClick={() => setChosen(allChosen ? new Set() : new Set(tasks.map((task) => task.id)))}
          >
            {allChosen ? 'Select none' : 'Select all'}
          </button>
        </div>
        <ul className="check-list">
          {tasks.map((task) => (
            <li key={task.id}>
              <label>
                <input type="checkbox" checked={chosen.has(task.id)} onChange={() => toggle(task.id)} />
                <span className="task-icon small" aria-hidden="true">{task.icon}</span>
                <span className="import-text">
                  <span className="import-name">{task.name}</span>
                  <span className="muted">{frequencyLabel(task.every, task.unit)}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <p className="fine-print">
        Your calendar won’t know when you mark a job done here, so if you finish one late its calendar dates stay put. Add it again after a big
        change. Google Calendar uses its own alert settings for imported events.
      </p>
    </Sheet>
  );
}
