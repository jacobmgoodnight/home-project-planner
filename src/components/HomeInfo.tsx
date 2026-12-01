import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { DEFAULT_ITEM_ICON, LIMITS, cleanName, normalizeLink } from '../lib/model.ts';
import type { HomeItem, ItemDraft, Task } from '../lib/model.ts';
import { ITEM_ICONS } from '../lib/starters.ts';
import { PlusIcon, TrashIcon } from './Icons.tsx';
import { Sheet } from './Sheet.tsx';
import { warrantyText } from './TaskDetails.tsx';

const QUICK_ADD: ReadonlyArray<[string, string]> = [
  ['Furnace / AC', '🌡️'],
  ['Water heater', '🚿'],
  ['Refrigerator', '🧊'],
  ['Dishwasher', '🍽️'],
  ['Washer & dryer', '🧺'],
  ['Paint colors', '🎨'],
];

interface HomeInfoListProps {
  items: readonly HomeItem[];
  tasks: readonly Task[];
  today: string;
  onClose(): void;
  onOpen(id: string): void;
  onAdd(name?: string, icon?: string): void;
}

/** Model numbers, warranties, manuals and paint colors, in one list. */
export function HomeInfoList({ items, tasks, today, onClose, onOpen, onAdd }: HomeInfoListProps) {
  const sorted = [...items].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Sheet
      title="Home info"
      onClose={onClose}
      footer={
        <button type="button" className="button primary" onClick={() => onAdd()}>
          <PlusIcon /> Add something
        </button>
      }
    >
      {sorted.length === 0 ? (
        <>
          <p className="muted">Keep model numbers, warranty dates, manuals and paint colors in one place, and link them to your jobs.</p>
          <div className="chips quick-add">
            {QUICK_ADD.map(([name, icon]) => (
              <button key={name} type="button" className="chip" onClick={() => onAdd(name, icon)}>
                {icon} {name}
              </button>
            ))}
          </div>
        </>
      ) : (
        <ul className="menu">
          {sorted.map((item) => {
            const jobs = tasks.filter((task) => task.itemId === item.id).length;
            const detail = [
              item.model && `Model ${item.model}`,
              item.warrantyUntil && warrantyText(item.warrantyUntil, today),
              jobs ? `${jobs} job${jobs === 1 ? '' : 's'}` : '',
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <li key={item.id}>
                <button type="button" className="menu-item" onClick={() => onOpen(item.id)}>
                  <span className="task-icon small" aria-hidden="true">{item.icon}</span>
                  <span className="menu-text">
                    <span className="menu-title">{item.name}</span>
                    {detail ? <span className="menu-detail">{detail}</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}

interface ItemFormProps {
  item?: HomeItem;
  /** Prefill for a new entry. */
  initialName?: string;
  initialIcon?: string;
  linkedJobs: readonly Task[];
  onCancel(): void;
  onSave(draft: ItemDraft): void;
  onDelete(): void;
}

export function ItemForm({ item, initialName, initialIcon, linkedJobs, onCancel, onSave, onDelete }: ItemFormProps) {
  const formId = useId();
  const [name, setName] = useState(item?.name ?? initialName ?? '');
  const [icon, setIcon] = useState(item?.icon ?? initialIcon ?? DEFAULT_ITEM_ICON);
  const [model, setModel] = useState(item?.model ?? '');
  const [serial, setSerial] = useState(item?.serial ?? '');
  const [warranty, setWarranty] = useState(item?.warrantyUntil ?? '');
  const [link, setLink] = useState(item?.link ?? '');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!cleanName(name)) next.name = 'Give it a name.';
    const normalized = normalizeLink(link);
    if (normalized === null) next.link = 'That doesn’t look like a web address.';
    setErrors(next);
    if (Object.keys(next).length) return;
    onSave({ name, icon, model, serial, warrantyUntil: warranty, link: normalized ?? '', notes: notes.trim() });
  }

  return (
    <Sheet
      title={item ? 'Edit home info' : 'Add home info'}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="button ghost" onClick={onCancel}>Cancel</button>
          <button type="submit" form={formId} className="button primary">Save</button>
        </>
      }
    >
      <form id={formId} className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor={`${formId}-name`}>Name</label>
          <input
            id={`${formId}-name`}
            className={`input${errors.name ? ' is-invalid' : ''}`}
            value={name}
            maxLength={LIMITS.name}
            placeholder="e.g. Furnace, Kitchen paint"
            onChange={(event) => setName(event.target.value)}
          />
          {errors.name ? <p className="field-error">{errors.name}</p> : null}
        </div>
        <fieldset className="field">
          <legend className="field-label">Icon</legend>
          <div className="icon-grid">
            {ITEM_ICONS.map((option) => (
              <label key={option} className="icon-option">
                <input type="radio" name={`${formId}-icon`} checked={icon === option} onChange={() => setIcon(option)} />
                <span aria-hidden="true">{option}</span>
                <span className="visually-hidden">{option}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="log-grid">
          <label className="field">
            <span className="field-label">Model</span>
            <input className="input" value={model} maxLength={LIMITS.short} autoCapitalize="characters" onChange={(event) => setModel(event.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Serial</span>
            <input className="input" value={serial} maxLength={LIMITS.short} autoCapitalize="characters" onChange={(event) => setSerial(event.target.value)} />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Warranty until <span className="optional">optional</span></span>
          <input type="date" className="input date-input" value={warranty} onChange={(event) => setWarranty(event.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Manual or product link <span className="optional">optional</span></span>
          <input
            className={`input${errors.link ? ' is-invalid' : ''}`}
            inputMode="url"
            autoCapitalize="off"
            spellCheck={false}
            value={link}
            maxLength={LIMITS.link}
            onChange={(event) => setLink(event.target.value)}
          />
          {errors.link ? <span className="field-error">{errors.link}</span> : null}
        </label>
        <label className="field">
          <span className="field-label">Notes <span className="optional">optional</span></span>
          <textarea
            className="input textarea"
            rows={3}
            value={notes}
            maxLength={LIMITS.notes}
            placeholder="Paint color codes, filter sizes, installer’s phone number…"
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
        {linkedJobs.length ? (
          <p className="field-hint">Linked jobs: {linkedJobs.map((task) => task.name).join(', ')}</p>
        ) : null}
      </form>
      {item ? (
        confirmDelete ? (
          <div className="panel danger-panel" role="alert">
            <p>Delete “{item.name}”?{linkedJobs.length ? ' Linked jobs are kept.' : ''}</p>
            <div className="button-pair">
              <button type="button" className="button secondary" onClick={() => setConfirmDelete(false)}>Keep it</button>
              <button type="button" className="button danger-solid" onClick={onDelete}>Delete</button>
            </div>
          </div>
        ) : (
          <div className="details-footer">
            <span />
            <button type="button" className="button ghost danger" onClick={() => setConfirmDelete(true)}>
              <TrashIcon /> Delete
            </button>
          </div>
        )
      ) : null}
    </Sheet>
  );
}
