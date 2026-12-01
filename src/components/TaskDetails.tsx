import { useState } from 'react';
import { addDays, formatDate } from '../lib/dates.ts';
import { LIMITS, sortedHistory } from '../lib/model.ts';
import { agoLabel, dueLabel, frequencyLabel, untilLabel } from '../lib/schedule.ts';
import type { TaskView } from '../lib/schedule.ts';
import { findStarter } from '../lib/starters.ts';
import { CalendarIcon, CheckIcon, ClockIcon, CloseIcon, EditIcon, ExternalIcon, TrashIcon } from './Icons.tsx';
import { Sheet } from './Sheet.tsx';
import { statusTone } from './TaskRow.tsx';

interface TaskDetailsProps {
  view: TaskView;
  today: string;
  onClose(): void;
  onDone(date: string, note?: string): void;
  onUndoToday(): void;
  /** A date pins the next due date; null returns to the normal schedule. */
  onReschedule(date: string | null): void;
  onRemoveEntry(id: string): void;
  onEdit(): void;
  onAddToCalendar(): void;
  onDelete(): void;
}

type Panel = 'none' | 'log' | 'reschedule' | 'delete';

const HISTORY_PREVIEW = 6;

export function TaskDetails({ view, today, onClose, onDone, onUndoToday, onReschedule, onRemoveEntry, onEdit, onAddToCalendar, onDelete }: TaskDetailsProps) {
  const { task, due, days, last } = view;
  const [panel, setPanel] = useState<Panel>('none');
  const [logDate, setLogDate] = useState(() => addDays(today, -1));
  const [logNote, setLogNote] = useState('');
  const [pickDate, setPickDate] = useState(due > today ? due : addDays(today, 7));
  const [showAllHistory, setShowAllHistory] = useState(false);
  const starter = findStarter(task.starterId);
  const history = sortedHistory(task);
  const visibleHistory = showAllHistory ? history : history.slice(0, HISTORY_PREVIEW);
  const dueNow = days <= 0;

  const togglePanel = (next: Panel) => setPanel((current) => (current === next ? 'none' : next));
  const dueText = days < 0 ? dueLabel(view, today) : capitalize(untilLabel(due, today));

  return (
    <Sheet title={task.name} onClose={onClose} hideTitle className="details-sheet">
      <div className="details-head">
        <span className="task-icon large" aria-hidden="true">{task.icon}</span>
        <div>
          <p className="details-name" aria-hidden="true">{task.name}</p>
          <p className="muted">{frequencyLabel(task.every, task.unit)}</p>
        </div>
      </div>

      <dl className="facts">
        <div className={`fact tone-${statusTone(days)}`}>
          <dt>Next due</dt>
          <dd>
            <strong>{dueText}</strong>
            <span className="muted">{formatDate(due, today, undefined, true)}{task.dueDate && last && due !== today ? ' · rescheduled' : ''}</span>
          </dd>
        </div>
        <div className="fact">
          <dt>Last done</dt>
          <dd>
            {last ? (
              <>
                <strong>{capitalize(agoLabel(last, today))}</strong>
                <span className="muted">{formatDate(last, today, undefined, true)}</span>
              </>
            ) : (
              <strong>Not yet</strong>
            )}
          </dd>
        </div>
      </dl>

      <div className="details-actions">
        {last === today ? (
          <div className="done-today">
            <span>
              <CheckIcon /> Done today
            </span>
            <button type="button" className="button small ghost" onClick={onUndoToday}>Undo</button>
          </div>
        ) : (
          <button type="button" className="button primary wide" onClick={() => onDone(today)}>
            <CheckIcon /> Done today
          </button>
        )}
        <div className="button-pair">
          <button type="button" className="button secondary" aria-expanded={panel === 'log'} onClick={() => togglePanel('log')}>
            <CalendarIcon /> Done earlier
          </button>
          <button type="button" className="button secondary" aria-expanded={panel === 'reschedule'} onClick={() => togglePanel('reschedule')}>
            <ClockIcon /> {dueNow ? 'Snooze' : 'Change date'}
          </button>
        </div>
      </div>

      {panel === 'log' ? (
        <form
          className="panel"
          onSubmit={(event) => {
            event.preventDefault();
            if (logDate && logDate <= today) onDone(logDate, logNote);
          }}
        >
          <label className="field-label" htmlFor="log-date">When did you do it?</label>
          <input id="log-date" type="date" className="input" max={today} value={logDate} required onChange={(event) => setLogDate(event.target.value)} />
          <label className="field-label" htmlFor="log-note">Note <span className="optional">optional</span></label>
          <input
            id="log-note"
            className="input"
            maxLength={LIMITS.note}
            value={logNote}
            placeholder="e.g. Used MERV 11, $24"
            onChange={(event) => setLogNote(event.target.value)}
          />
          <button type="submit" className="button primary" disabled={!logDate || logDate > today}>Save</button>
        </form>
      ) : null}

      {panel === 'reschedule' ? (
        <div className="panel">
          {dueNow ? (
            <div className="chips">
              {[
                ['Tomorrow', 1],
                ['In 3 days', 3],
                ['Next week', 7],
                ['In 2 weeks', 14],
              ].map(([label, offset]) => (
                <button key={label} type="button" className="chip" onClick={() => onReschedule(addDays(today, Number(offset)))}>
                  {label}
                </button>
              ))}
            </div>
          ) : null}
          <form
            className="inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (pickDate && pickDate >= today) onReschedule(pickDate);
            }}
          >
            <label className="visually-hidden" htmlFor="pick-date">New due date</label>
            <input id="pick-date" type="date" className="input" min={today} value={pickDate} required onChange={(event) => setPickDate(event.target.value)} />
            <button type="submit" className="button primary" disabled={!pickDate || pickDate < today}>Set date</button>
          </form>
          {task.dueDate && last ? (
            <button type="button" className="link-button" onClick={() => onReschedule(null)}>
              Go back to the normal schedule
            </button>
          ) : null}
        </div>
      ) : null}

      {task.notes || task.link || starter ? (
        <section className="details-section">
          <h3 className="section-label">{task.notes ? 'Notes' : starter ? 'Tip' : 'Link'}</h3>
          {task.notes ? <p className="notes">{task.notes}</p> : null}
          {!task.notes && starter ? <p className="tip">{starter.tip}</p> : null}
          {task.link ? (
            <a className="link-out" href={task.link} target="_blank" rel="noopener noreferrer">
              <ExternalIcon /> Open link <span className="muted link-host">{hostOf(task.link)}</span>
            </a>
          ) : null}
        </section>
      ) : null}

      <section className="details-section">
        <h3 className="section-label">History</h3>
        {history.length === 0 ? (
          <p className="muted">Nothing logged yet. Tap “Done today” when you do it.</p>
        ) : (
          <ul className="history">
            {visibleHistory.map((entry) => (
              <li key={entry.id}>
                <div>
                  <span className="history-date">{formatDate(entry.date, today, undefined, true)}</span>
                  <span className="muted"> · {agoLabel(entry.date, today)}</span>
                  {entry.note ? <p className="history-note">{entry.note}</p> : null}
                </div>
                <button
                  type="button"
                  className="icon-button subtle"
                  aria-label={`Remove ${formatDate(entry.date, today)} from history`}
                  onClick={() => onRemoveEntry(entry.id)}
                >
                  <CloseIcon width={16} height={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {history.length > HISTORY_PREVIEW ? (
          <button type="button" className="link-button" onClick={() => setShowAllHistory((value) => !value)}>
            {showAllHistory ? 'Show less' : `Show all ${history.length}`}
          </button>
        ) : null}
      </section>

      <div className="details-footer">
        <button type="button" className="button ghost" onClick={onEdit}>
          <EditIcon /> Edit
        </button>
        <button type="button" className="button ghost" onClick={onAddToCalendar}>
          <CalendarIcon /> Calendar
        </button>
        <button type="button" className="button ghost danger" aria-expanded={panel === 'delete'} onClick={() => togglePanel('delete')}>
          <TrashIcon /> Delete
        </button>
      </div>
      {panel === 'delete' ? (
        <div className="panel danger-panel" role="alert">
          <p>Delete “{task.name}” and its history?</p>
          <div className="button-pair">
            <button type="button" className="button secondary" onClick={() => setPanel('none')}>Keep it</button>
            <button type="button" className="button danger-solid" onClick={onDelete}>Delete</button>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function hostOf(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

