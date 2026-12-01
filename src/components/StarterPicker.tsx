import { useMemo, useState } from 'react';
import { createTask } from '../lib/model.ts';
import type { Task, Unit } from '../lib/model.ts';
import { FREQUENCY_PRESETS, frequencyLabel } from '../lib/schedule.ts';
import { STARTERS, STARTER_GROUPS } from '../lib/starters.ts';
import type { Starter } from '../lib/starters.ts';
import { LastDonePicker, NOT_SURE, toLastDone } from './LastDonePicker.tsx';
import type { LastDoneChoice } from './LastDonePicker.tsx';
import { BackIcon } from './Icons.tsx';

interface StarterPickerProps {
  existing: readonly Task[];
  today: string;
  onAdd(tasks: Task[]): void;
  /** Preselect the recommended starters (first run). */
  preselect: boolean;
  /** Show the heading above the list (the first-run page has its own). */
  showIntro?: boolean;
}

interface Selection {
  every: number;
  unit: Unit;
  lastDone: LastDoneChoice;
}

const presetValue = (every: number, unit: Unit) => `${every}-${unit}`;

export function isStarterAdded(starter: Starter, tasks: readonly Task[]): boolean {
  const name = starter.name.toLowerCase();
  return tasks.some((task) => task.starterId === starter.id || task.name.toLowerCase() === name);
}

export function StarterPicker({ existing, today, onAdd, preselect, showIntro = true }: StarterPickerProps) {
  const [step, setStep] = useState<'pick' | 'when'>('pick');
  const [showErrors, setShowErrors] = useState(false);
  const [selected, setSelected] = useState<Record<string, Selection>>(() => {
    const initial: Record<string, Selection> = {};
    if (preselect) {
      for (const starter of STARTERS) {
        if (starter.preselect && !isStarterAdded(starter, existing)) {
          initial[starter.id] = { every: starter.every, unit: starter.unit, lastDone: NOT_SURE };
        }
      }
    }
    return initial;
  });

  const chosen = useMemo(() => STARTERS.filter((starter) => selected[starter.id]), [selected]);
  const count = chosen.length;
  const taskWord = count === 1 ? 'task' : 'tasks';

  function toggle(starter: Starter) {
    setSelected((current) => {
      const next = { ...current };
      if (next[starter.id]) delete next[starter.id];
      else next[starter.id] = { every: starter.every, unit: starter.unit, lastDone: NOT_SURE };
      return next;
    });
  }

  function update(id: string, change: Partial<Selection>) {
    setSelected((current) => ({ ...current, [id]: { ...current[id], ...change } }));
  }

  function finish() {
    const missing = chosen.some((starter) => toLastDone(selected[starter.id].lastDone, today) === null);
    if (missing) {
      setShowErrors(true);
      return;
    }
    const now = new Date();
    onAdd(
      chosen.map((starter) => {
        const choice = selected[starter.id];
        return createTask(
          { name: starter.name, icon: starter.icon, every: choice.every, unit: choice.unit, starterId: starter.id },
          toLastDone(choice.lastDone, today) ?? { kind: 'unknown' },
          today,
          now,
        );
      }),
    );
  }

  if (step === 'when') {
    return (
      <div className="picker">
        <div className="picker-intro">
          <h2 className="picker-title">When did you last do these?</h2>
          <p className="muted">Not sure? That’s fine — it’ll show up as due today so you can check it.</p>
        </div>
        <ul className="when-list">
          {chosen.map((starter) => (
            <li key={starter.id} className="when-row">
              <div className="when-name">
                <span className="task-icon small" aria-hidden="true">{starter.icon}</span>
                <span>{starter.name}</span>
              </div>
              <LastDonePicker
                label={`Last done: ${starter.name}`}
                today={today}
                value={selected[starter.id].lastDone}
                invalid={showErrors && toLastDone(selected[starter.id].lastDone, today) === null}
                onChange={(lastDone) => update(starter.id, { lastDone })}
              />
            </li>
          ))}
        </ul>
        {showErrors ? <p className="form-error" role="alert">Pick a date for each task marked “Pick a date”, or choose “Not sure”.</p> : null}
        <div className="picker-footer">
          <button type="button" className="button ghost" onClick={() => setStep('pick')}>
            <BackIcon /> Back
          </button>
          <button type="button" className="button primary" onClick={finish}>
            Start tracking {count} {taskWord}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="picker">
      {showIntro ? (
        <div className="picker-intro">
          <p className="muted">Pick what applies to your home. You can change how often anytime.</p>
        </div>
      ) : null}
      {STARTER_GROUPS.map((group) => (
        <section key={group} className="picker-group" aria-label={group}>
          <h3 className="section-label">{group}</h3>
          <ul className="starter-list">
            {STARTERS.filter((starter) => starter.group === group).map((starter) => {
              const added = isStarterAdded(starter, existing);
              const selection = selected[starter.id];
              const inputId = `starter-${starter.id}`;
              return (
                <li key={starter.id} className={`starter-row${selection ? ' is-selected' : ''}${added ? ' is-added' : ''}`}>
                  <input
                    id={inputId}
                    type="checkbox"
                    className="starter-check"
                    checked={!!selection || added}
                    disabled={added}
                    onChange={() => toggle(starter)}
                  />
                  <label htmlFor={inputId} className="starter-label">
                    <span className="task-icon small" aria-hidden="true">{starter.icon}</span>
                    <span className="starter-text">
                      <span className="starter-name">{starter.name}</span>
                      {added ? <span className="starter-meta">Already added</span> : !selection ? (
                        <span className="starter-meta">{frequencyLabel(starter.every, starter.unit)}</span>
                      ) : null}
                    </span>
                  </label>
                  {selection ? (
                    <select
                      className="select compact starter-frequency"
                      aria-label={`How often: ${starter.name}`}
                      value={presetValue(selection.every, selection.unit)}
                      onChange={(event) => {
                        const preset = FREQUENCY_PRESETS.find((p) => presetValue(p.every, p.unit) === event.target.value);
                        if (preset) update(starter.id, { every: preset.every, unit: preset.unit });
                      }}
                    >
                      {FREQUENCY_PRESETS.map((preset) => (
                        <option key={presetValue(preset.every, preset.unit)} value={presetValue(preset.every, preset.unit)}>
                          {frequencyLabel(preset.every, preset.unit)}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <div className="picker-footer">
        <span className="picker-count" aria-live="polite">{count ? `${count} selected` : 'Nothing selected'}</span>
        <button type="button" className="button primary" disabled={count === 0} onClick={() => setStep('when')}>
          Continue
        </button>
      </div>
    </div>
  );
}
