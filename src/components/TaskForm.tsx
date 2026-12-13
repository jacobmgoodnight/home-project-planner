import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { formatDate, isDateString } from '../lib/dates.ts';
import { DEFAULT_ICON, LIMITS, UNITS, cleanName, normalizeLink } from '../lib/model.ts';
import type { HomeItem, LastDone, Task, Unit } from '../lib/model.ts';
import { addInterval, frequencyLabel, nextDueDate, untilLabel } from '../lib/schedule.ts';
import { AREAS, ICONS, STARTERS, taskArea } from '../lib/starters.ts';
import { LastDonePicker, NOT_SURE, toLastDone } from './LastDonePicker.tsx';
import type { LastDoneChoice } from './LastDonePicker.tsx';
import { Sheet } from './Sheet.tsx';

export interface TaskFormValues {
  name: string;
  icon: string;
  every: number;
  unit: Unit;
  notes: string;
  link: string;
  starterId?: string;
  /** Only for new tasks. */
  lastDone?: LastDone;
  /** A date means a fixed schedule from that date; null means count from the last completion. */
  anchorDate: string | null;
  supply: string;
  /** null = spares not tracked. */
  spares: number | null;
  /** '' = not linked. */
  itemId: string;
  /** '' = default for the job. */
  area: string;
  /** One checklist step per entry. */
  steps: string[];
}

interface TaskFormProps {
  task?: Task;
  items: readonly HomeItem[];
  today: string;
  onCancel(): void;
  onSubmit(values: TaskFormValues): void;
}

const QUICK_FREQUENCIES: ReadonlyArray<{ every: number; unit: Unit }> = [
  { every: 1, unit: 'month' },
  { every: 3, unit: 'month' },
  { every: 6, unit: 'month' },
  { every: 1, unit: 'year' },
];

const UNIT_LABELS: Record<Unit, [string, string]> = {
  day: ['day', 'days'],
  week: ['week', 'weeks'],
  month: ['month', 'months'],
  year: ['year', 'years'],
};

const findStarterByName = (name: string) => {
  const key = cleanName(name).toLowerCase();
  return STARTERS.find((starter) => starter.name.toLowerCase() === key);
};

export function TaskForm({ task, items, today, onCancel, onSubmit }: TaskFormProps) {
  const editing = task !== undefined;
  const formId = useId();
  const listId = useId();
  const [name, setName] = useState(task?.name ?? '');
  const [icon, setIcon] = useState(task?.icon ?? DEFAULT_ICON);
  const [every, setEvery] = useState(String(task?.every ?? 1));
  const [unit, setUnit] = useState<Unit>(task?.unit ?? 'month');
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [link, setLink] = useState(task?.link ?? '');
  const [lastDone, setLastDone] = useState<LastDoneChoice>(NOT_SURE);
  const [fixed, setFixed] = useState(task?.anchorDate !== undefined);
  const [anchor, setAnchor] = useState(task ? nextDueDate(task, today) : today);
  const [supply, setSupply] = useState(task?.supply ?? '');
  const [spares, setSpares] = useState(task?.spares === undefined ? '' : String(task.spares));
  const [itemId, setItemId] = useState(task?.itemId ?? '');
  const [area, setArea] = useState(task ? (task.area ?? '') : '');
  const [steps, setSteps] = useState((task?.steps ?? []).map((step) => step.text).join('\n'));
  const areaListId = useId();
  const [customized, setCustomized] = useState(editing);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const everyNumber = Number(every);
  const everyValid = Number.isInteger(everyNumber) && everyNumber >= 1 && everyNumber <= LIMITS.every;

  function changeName(value: string) {
    setName(value);
    const starter = findStarterByName(value);
    if (starter && !customized) {
      setIcon(starter.icon);
      setEvery(String(starter.every));
      setUnit(starter.unit);
    }
  }

  function preview(): string {
    if (fixed) {
      if (!isDateString(anchor) || !everyValid) return '';
      return `Due ${formatDate(anchor, today, undefined, true)} (${untilLabel(anchor, today)}), then ${frequencyLabel(everyNumber, unit).toLowerCase()} on the same date.`;
    }
    const choice = toLastDone(lastDone, today);
    if (!choice || !everyValid) return '';
    if (choice.kind === 'unknown') return 'It will show up as due today.';
    const due = addInterval(choice.date, everyNumber, unit);
    if (due <= today) return 'It will show up as due now.';
    return `Next due ${formatDate(due, today, undefined, true)} (${untilLabel(due, today)}).`;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const cleaned = cleanName(name);
    if (!cleaned) nextErrors.name = 'Give the task a name.';
    if (!everyValid) nextErrors.every = `Enter a whole number from 1 to ${LIMITS.every}.`;
    const normalizedLink = normalizeLink(link);
    if (normalizedLink === null) nextErrors.link = 'That doesn’t look like a web address.';
    const choice = editing || fixed ? undefined : toLastDone(lastDone, today);
    if (!editing && !fixed && choice === null) nextErrors.lastDone = 'Pick the date, or choose “Not sure”.';
    if (fixed && !isDateString(anchor)) nextErrors.anchor = 'Pick the next due date.';
    const sparesNumber = spares.trim() === '' ? null : Number(spares);
    if (sparesNumber !== null && !(Number.isInteger(sparesNumber) && sparesNumber >= 0 && sparesNumber <= LIMITS.spares)) {
      nextErrors.spares = 'Enter a whole number, or leave it empty.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const starter = findStarterByName(cleaned);
    onSubmit({
      name: cleaned,
      icon,
      every: everyNumber,
      unit,
      notes: notes.trim(),
      link: normalizedLink ?? '',
      starterId: editing ? task?.starterId : starter?.id,
      lastDone: choice ?? undefined,
      anchorDate: fixed ? anchor : null,
      supply: supply.trim(),
      spares: sparesNumber,
      itemId,
      area: area.trim(),
      steps: steps.split('\n'),
    });
  }

  const unitWord = (u: Unit) => UNIT_LABELS[u][everyNumber === 1 ? 0 : 1];
  const previewText = editing && !fixed ? '' : preview();

  return (
    <Sheet
      title={editing ? 'Edit task' : 'New task'}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="button ghost" onClick={onCancel}>Cancel</button>
          <button type="submit" form={formId} className="button primary">{editing ? 'Save changes' : 'Add task'}</button>
        </>
      }
    >
      <form id={formId} className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor={`${formId}-name`} className="field-label">What needs doing?</label>
          <input
            id={`${formId}-name`}
            className={`input${errors.name ? ' is-invalid' : ''}`}
            list={listId}
            value={name}
            maxLength={LIMITS.name}
            autoComplete="off"
            placeholder="e.g. Replace air filter"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${formId}-name-error` : undefined}
            onChange={(event) => changeName(event.target.value)}
          />
          <datalist id={listId}>
            {STARTERS.map((starter) => <option key={starter.id} value={starter.name} />)}
          </datalist>
          {errors.name ? <p id={`${formId}-name-error`} className="field-error">{errors.name}</p> : null}
        </div>

        <fieldset className="field">
          <legend className="field-label">How often?</legend>
          <div className="chips">
            {QUICK_FREQUENCIES.map((option) => (
              <button
                key={`${option.every}-${option.unit}`}
                type="button"
                className="chip"
                aria-pressed={everyNumber === option.every && unit === option.unit}
                onClick={() => {
                  setEvery(String(option.every));
                  setUnit(option.unit);
                  setCustomized(true);
                }}
              >
                {frequencyLabel(option.every, option.unit)}
              </button>
            ))}
          </div>
          <div className="frequency-row">
            <span>Every</span>
            <input
              className={`input number-input${errors.every ? ' is-invalid' : ''}`}
              type="number"
              inputMode="numeric"
              min={1}
              max={LIMITS.every}
              step={1}
              value={every}
              aria-label="Number"
              aria-invalid={errors.every ? true : undefined}
              onChange={(event) => {
                setEvery(event.target.value);
                setCustomized(true);
              }}
            />
            <select
              className="select"
              aria-label="Unit"
              value={unit}
              onChange={(event) => {
                setUnit(event.target.value as Unit);
                setCustomized(true);
              }}
            >
              {UNITS.map((u) => <option key={u} value={u}>{unitWord(u)}</option>)}
            </select>
          </div>
          {errors.every ? <p className="field-error">{errors.every}</p> : null}
          <label className="switch-row">
            <input
              type="checkbox"
              role="switch"
              checked={fixed}
              aria-labelledby={`${formId}-fixed`}
              aria-describedby={`${formId}-fixed-hint`}
              onChange={(event) => setFixed(event.target.checked)}
            />
            <span>
              <span className="switch-title" id={`${formId}-fixed`}>Same dates every time</span>
              <span className="muted" id={`${formId}-fixed-hint`}>For seasonal jobs like lawn feeding: doing it late doesn’t move the next date.</span>
            </span>
          </label>
        </fieldset>

        {fixed ? (
          <div className="field">
            <label className="field-label" htmlFor={`${formId}-anchor`}>Next due</label>
            <input
              id={`${formId}-anchor`}
              type="date"
              className={`input date-input${errors.anchor ? ' is-invalid' : ''}`}
              value={anchor}
              onChange={(event) => setAnchor(event.target.value)}
            />
            {errors.anchor ? <p className="field-error">{errors.anchor}</p> : previewText ? <p className="field-hint">{previewText}</p> : null}
          </div>
        ) : null}

        {!editing && !fixed ? (
          <div className="field">
            <span className="field-label" id={`${formId}-last`}>When did you last do it?</span>
            <LastDonePicker
              label="When did you last do it?"
              today={today}
              value={lastDone}
              invalid={!!errors.lastDone}
              onChange={setLastDone}
            />
            {errors.lastDone ? <p className="field-error">{errors.lastDone}</p> : previewText ? <p className="field-hint">{previewText}</p> : null}
          </div>
        ) : null}

        <fieldset className="field">
          <legend className="field-label">Icon</legend>
          <div className="icon-grid">
            {ICONS.map((option) => (
              <label key={option} className="icon-option">
                <input
                  type="radio"
                  name={`${formId}-icon`}
                  value={option}
                  checked={icon === option}
                  onChange={() => {
                    setIcon(option);
                    setCustomized(true);
                  }}
                />
                <span aria-hidden="true">{option}</span>
                <span className="visually-hidden">{option}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor={`${formId}-supply`} className="field-label">What you need <span className="optional">optional</span></label>
          <div className="supply-row">
            <input
              id={`${formId}-supply`}
              className="input"
              maxLength={LIMITS.short}
              value={supply}
              placeholder="e.g. 16×25×1 MERV 8 filter"
              onChange={(event) => setSupply(event.target.value)}
            />
            <label className="spares-field">
              <span className="muted">Spares</span>
              <input
                className={`input number-input${errors.spares ? ' is-invalid' : ''}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={LIMITS.spares}
                value={spares}
                placeholder="–"
                aria-label="Spares on hand"
                onChange={(event) => setSpares(event.target.value)}
              />
            </label>
          </div>
          {errors.spares ? (
            <p className="field-error">{errors.spares}</p>
          ) : (
            <p className="field-hint">You’ll get an “order ahead” reminder 3 weeks before it’s due when you have no spares.</p>
          )}
        </div>

        <div className="field">
          <label htmlFor={`${formId}-area`} className="field-label">Area <span className="optional">optional</span></label>
          <input
            id={`${formId}-area`}
            className="input"
            list={areaListId}
            maxLength={LIMITS.short}
            value={area}
            placeholder={task ? taskArea({ starterId: task.starterId }) : 'e.g. Kitchen & laundry'}
            onChange={(event) => setArea(event.target.value)}
          />
          <datalist id={areaListId}>
            {AREAS.map((option) => <option key={option} value={option} />)}
          </datalist>
        </div>

        <div className="field">
          <label htmlFor={`${formId}-steps`} className="field-label">Checklist <span className="optional">optional, one step per line</span></label>
          <textarea
            id={`${formId}-steps`}
            className="input textarea"
            rows={3}
            value={steps}
            placeholder={'Shut off the water\nSwap the cartridge\nRun the tap for 5 minutes'}
            onChange={(event) => setSteps(event.target.value)}
          />
        </div>

        {items.length ? (
          <div className="field">
            <label htmlFor={`${formId}-item`} className="field-label">For <span className="optional">optional</span></label>
            <select id={`${formId}-item`} className="select wide-select" value={itemId} onChange={(event) => setItemId(event.target.value)}>
              <option value="">Nothing in Home info</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.icon} {item.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor={`${formId}-notes`} className="field-label">Notes <span className="optional">optional</span></label>
          <textarea
            id={`${formId}-notes`}
            className="input textarea"
            rows={3}
            maxLength={LIMITS.notes}
            value={notes}
            placeholder="Model number, where to buy, how-to…"
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor={`${formId}-link`} className="field-label">Link <span className="optional">optional</span></label>
          <input
            id={`${formId}-link`}
            className={`input${errors.link ? ' is-invalid' : ''}`}
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={LIMITS.link}
            value={link}
            placeholder="Where to reorder it"
            aria-invalid={errors.link ? true : undefined}
            onChange={(event) => setLink(event.target.value)}
          />
          {errors.link ? <p className="field-error">{errors.link}</p> : null}
        </div>
      </form>
    </Sheet>
  );
}
