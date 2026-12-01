import { isDateString } from '../lib/dates.ts';
import type { LastDone } from '../lib/model.ts';

export interface LastDoneChoice {
  mode: 'unknown' | 'today' | 'date';
  date: string;
}

export const NOT_SURE: LastDoneChoice = { mode: 'unknown', date: '' };

/** Converts the picker's state; null means a date still needs to be chosen. */
export function toLastDone(choice: LastDoneChoice, today: string): LastDone | null {
  if (choice.mode === 'unknown') return { kind: 'unknown' };
  if (choice.mode === 'today') return { kind: 'date', date: today };
  return isDateString(choice.date) && choice.date <= today ? { kind: 'date', date: choice.date } : null;
}

interface LastDonePickerProps {
  value: LastDoneChoice;
  onChange(value: LastDoneChoice): void;
  today: string;
  /** Accessible label for the group, e.g. the task name. */
  label: string;
  invalid?: boolean;
}

export function LastDonePicker({ value, onChange, today, label, invalid }: LastDonePickerProps) {
  const options: Array<[LastDoneChoice['mode'], string]> = [
    ['unknown', 'Not sure'],
    ['today', 'Today'],
    ['date', 'Pick a date'],
  ];
  return (
    <div className="last-done" role="group" aria-label={label}>
      <div className="chips">
        {options.map(([mode, text]) => (
          <button
            key={mode}
            type="button"
            className="chip"
            aria-pressed={value.mode === mode}
            onClick={() => onChange({ mode, date: value.date })}
          >
            {text}
          </button>
        ))}
      </div>
      {value.mode === 'date' ? (
        <input
          type="date"
          className={`input date-input${invalid ? ' is-invalid' : ''}`}
          aria-label={`Date ${label.toLowerCase()}`}
          max={today}
          value={value.date}
          aria-invalid={invalid || undefined}
          onChange={(event) => onChange({ mode: 'date', date: event.target.value })}
        />
      ) : null}
    </div>
  );
}
