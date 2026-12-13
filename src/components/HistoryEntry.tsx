import { useState } from 'react';
import { formatMoney, parseMoney } from '../lib/costs.ts';
import { formatDate } from '../lib/dates.ts';
import { LIMITS } from '../lib/model.ts';
import type { Completion, CompletionChanges } from '../lib/model.ts';
import { agoLabel } from '../lib/schedule.ts';
import { CloseIcon } from './Icons.tsx';

interface HistoryEntryProps {
  entry: Completion;
  today: string;
  onSave(changes: CompletionChanges): void;
  onRemove(): void;
}

/** One logged completion; tap it to correct the date, cost or note. */
export function HistoryEntry({ entry, today, onSave, onRemove }: HistoryEntryProps) {
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(entry.date);
  const [cost, setCost] = useState(entry.costCents ? (entry.costCents / 100).toFixed(2) : '');
  const [note, setNote] = useState(entry.note ?? '');
  const costCents = parseMoney(cost);

  if (!editing) {
    return (
      <li>
        <button
          type="button"
          className="history-main"
          aria-label={`Edit ${formatDate(entry.date, today)} entry`}
          onClick={() => {
            setDate(entry.date);
            setCost(entry.costCents ? (entry.costCents / 100).toFixed(2) : '');
            setNote(entry.note ?? '');
            setEditing(true);
          }}
        >
          <span className="history-date">{formatDate(entry.date, today, undefined, true)}</span>
          <span className="muted"> · {agoLabel(entry.date, today)}</span>
          {entry.costCents ? <span className="history-cost"> · {formatMoney(entry.costCents)}</span> : null}
          {entry.note ? <span className="history-note">{entry.note}</span> : null}
        </button>
        <button type="button" className="icon-button subtle" aria-label={`Remove ${formatDate(entry.date, today)} from history`} onClick={onRemove}>
          <CloseIcon width={16} height={16} />
        </button>
      </li>
    );
  }

  return (
    <li className="history-editing">
      <form
        className="panel history-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!date || date > today || costCents === null) return;
          onSave({ date, note, costCents: costCents ?? null });
          setEditing(false);
        }}
      >
        <div className="log-grid">
          <label className="field">
            <span className="field-label">Date</span>
            <input type="date" className="input" max={today} value={date} required onChange={(event) => setDate(event.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Cost</span>
            <input
              className={`input${costCents === null ? ' is-invalid' : ''}`}
              inputMode="decimal"
              value={cost}
              placeholder="$0.00"
              onChange={(event) => setCost(event.target.value)}
            />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Note</span>
          <input className="input" maxLength={LIMITS.note} value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <div className="button-pair">
          <button type="button" className="button secondary" onClick={() => setEditing(false)}>Cancel</button>
          <button type="submit" className="button primary" disabled={!date || date > today || costCents === null}>Save</button>
        </div>
      </form>
    </li>
  );
}
