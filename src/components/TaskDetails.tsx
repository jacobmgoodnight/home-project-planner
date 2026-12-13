import { useState } from 'react';
import { addDays, formatDate } from '../lib/dates.ts';
import { formatMoney, parseMoney } from '../lib/costs.ts';
import { LIMITS, sortedHistory } from '../lib/model.ts';
import type { CompletionChanges, CompletionDetails, HomeItem } from '../lib/model.ts';
import { HistoryEntry } from './HistoryEntry.tsx';
import { agoLabel, dueLabel, frequencyLabel, untilLabel } from '../lib/schedule.ts';
import type { TaskView } from '../lib/schedule.ts';
import { findStarter } from '../lib/starters.ts';
import { CalendarIcon, CheckIcon, ClockIcon, EditIcon, ExternalIcon, TrashIcon } from './Icons.tsx';
import { Sheet } from './Sheet.tsx';
import { statusTone } from './TaskRow.tsx';

interface TaskDetailsProps {
  view: TaskView;
  item?: HomeItem;
  today: string;
  onClose(): void;
  onDone(date: string, details?: CompletionDetails): void;
  /** Adds (or with a negative number removes) spares on hand. */
  onSpares(change: number): void;
  onUndoToday(): void;
  /** A date pins the next due date; null returns to the normal schedule. */
  onReschedule(date: string | null): void;
  onRemoveEntry(id: string): void;
  onEditEntry(id: string, changes: CompletionChanges): void;
  onToggleStep(id: string): void;
  onOpenItem(): void;
  onEdit(): void;
  onAddToCalendar(): void;
  onDelete(): void;
}

type Panel = 'none' | 'log' | 'reschedule' | 'delete';

const HISTORY_PREVIEW = 6;

export function TaskDetails({ view, item, today, onClose, onDone, onSpares, onUndoToday, onReschedule, onRemoveEntry, onEditEntry, onToggleStep, onOpenItem, onEdit, onAddToCalendar, onDelete }: TaskDetailsProps) {
  const { task, due, days, last } = view;
  const [panel, setPanel] = useState<Panel>('none');
  const [logDate, setLogDate] = useState(today);
  const [logNote, setLogNote] = useState('');
  const [logCost, setLogCost] = useState('');
  const costCents = parseMoney(logCost);
  const year = Number(today.slice(0, 4));
  const spentThisYear = task.history.reduce((sum, e) => sum + (e.date.startsWith(`${year}-`) ? (e.costCents ?? 0) : 0), 0);
  const spentTotal = task.history.reduce((sum, e) => sum + (e.costCents ?? 0), 0);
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
          <p className="muted">
            {frequencyLabel(task.every, task.unit)}
            {task.anchorDate ? ' · same dates' : ''}
          </p>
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
            <CalendarIcon /> Log details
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
            if (logDate && logDate <= today && costCents !== null) onDone(logDate, { note: logNote, costCents });
          }}
        >
          <div className="log-grid">
            <label className="field">
              <span className="field-label">Date done</span>
              <input type="date" className="input" max={today} value={logDate} required onChange={(event) => setLogDate(event.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Cost <span className="optional">optional</span></span>
              <input
                className={`input${costCents === null ? ' is-invalid' : ''}`}
                inputMode="decimal"
                value={logCost}
                placeholder="$0.00"
                aria-invalid={costCents === null || undefined}
                onChange={(event) => setLogCost(event.target.value)}
              />
            </label>
          </div>
          {costCents === null ? <p className="field-error">Enter an amount like 24 or 24.99.</p> : null}
          <label className="field-label" htmlFor="log-note">Note <span className="optional">optional</span></label>
          <input
            id="log-note"
            className="input"
            maxLength={LIMITS.note}
            value={logNote}
            placeholder="e.g. Used MERV 11 from the hardware store"
            onChange={(event) => setLogNote(event.target.value)}
          />
          <button type="submit" className="button primary" disabled={!logDate || logDate > today || costCents === null}>
            Save
          </button>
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

      {task.steps?.length ? (
        <section className="details-section">
          <h3 className="section-label">
            Checklist <span className="count">{(task.stepsDone ?? []).length} of {task.steps.length}</span>
          </h3>
          <ul className="steps">
            {task.steps.map((step) => {
              const done = (task.stepsDone ?? []).includes(step.id);
              return (
                <li key={step.id}>
                  <label className={`step${done ? ' is-done' : ''}`}>
                    <input type="checkbox" checked={done} onChange={() => onToggleStep(step.id)} />
                    <span>{step.text}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {(task.stepsDone ?? []).length === task.steps.length && last !== today ? (
            <p className="field-hint">All checked — tap “Done today” to finish this round.</p>
          ) : null}
        </section>
      ) : null}

      {task.supply || task.spares !== undefined ? (
        <section className="details-section">
          <h3 className="section-label">What you need</h3>
          <div className="supply-card">
            <span className="supply-name">{task.supply || 'Spares'}</span>
            <div className="stepper" role="group" aria-label="Spares on hand">
              <button type="button" className="icon-button subtle" aria-label="One fewer spare" disabled={!task.spares} onClick={() => onSpares(-1)}>
                −
              </button>
              <span className="stepper-value">
                {task.spares === undefined ? 'No spares' : task.spares === 1 ? '1 spare' : `${task.spares} spares`}
              </span>
              <button type="button" className="icon-button subtle" aria-label="One more spare" onClick={() => onSpares(1)}>
                +
              </button>
            </div>
          </div>
          {task.link ? <LinkOut link={task.link} label="Buy again" /> : null}
        </section>
      ) : null}

      {item ? (
        <section className="details-section">
          <h3 className="section-label">For</h3>
          <div className="item-card">
            <button type="button" className="item-open" onClick={onOpenItem} aria-label={`Open ${item.name} in Home info`}>
              {item.photos?.length ? (
                <img className="item-thumb" src={item.photos[0].dataUrl} alt="" />
              ) : (
                <span className="task-icon small" aria-hidden="true">{item.icon}</span>
              )}
              <span className="import-text">
                <span className="import-name">{item.name}</span>
                <span className="muted">
                  {[item.model && `Model ${item.model}`, item.warrantyUntil && warrantyText(item.warrantyUntil, today), item.photos?.length ? `${item.photos.length} photo${item.photos.length === 1 ? '' : 's'}` : '']
                    .filter(Boolean)
                    .join(' · ') || 'Home info'}
                </span>
              </span>
            </button>
            {item.link ? (
              <a className="link-out compact" href={item.link} target="_blank" rel="noopener noreferrer">
                <ExternalIcon /> Manual
              </a>
            ) : null}
          </div>
        </section>
      ) : null}

      {task.notes || (task.link && !task.supply) || starter ? (
        <section className="details-section">
          <h3 className="section-label">{task.notes ? 'Notes' : starter ? 'Tip' : 'Link'}</h3>
          {task.notes ? <p className="notes">{task.notes}</p> : null}
          {!task.notes && starter ? <p className="tip">{starter.tip}</p> : null}
          {task.link && !task.supply ? <LinkOut link={task.link} label="Open link" /> : null}
        </section>
      ) : null}

      <section className="details-section">
        <h3 className="section-label">History</h3>
        {spentTotal ? (
          <p className="spent">
            Spent {formatMoney(spentThisYear)} this year{spentTotal !== spentThisYear ? ` · ${formatMoney(spentTotal)} in total` : ''}
          </p>
        ) : null}
        {history.length === 0 ? (
          <p className="muted">Nothing logged yet. Tap “Done today” when you do it.</p>
        ) : (
          <ul className="history">
            {visibleHistory.map((entry) => (
              <HistoryEntry
                key={entry.id}
                entry={entry}
                today={today}
                onSave={(changes) => onEditEntry(entry.id, changes)}
                onRemove={() => onRemoveEntry(entry.id)}
              />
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

export function warrantyText(until: string, today: string): string {
  return until < today ? `Warranty ended ${formatDate(until, today)}` : `Warranty until ${formatDate(until, today)}`;
}

function LinkOut({ link, label }: { link: string; label: string }) {
  return (
    <a className="link-out" href={link} target="_blank" rel="noopener noreferrer">
      <ExternalIcon /> {label} <span className="muted link-host">{hostOf(link)}</span>
    </a>
  );
}

function hostOf(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

