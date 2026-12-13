import { useEffect, useMemo, useState } from 'react';
import { formatDate, formatMonthDay } from '../lib/dates.ts';
import { FEATURES, GRASS_TYPES, createTask } from '../lib/model.ts';
import type { Feature, Grass, HomeProfile, Task, Unit } from '../lib/model.ts';
import { FREQUENCY_PRESETS, frequencyLabel, nextMonthDay } from '../lib/schedule.ts';
import { FEATURE_LABELS, GRASS_LABELS, STARTERS, STARTER_GROUPS, seasonMonthDay, starterApplies, starterPreselected } from '../lib/starters.ts';
import { isZip, zoneForZip } from '../lib/zones.ts';
import type { Starter } from '../lib/starters.ts';
import { LastDonePicker, NOT_SURE, toLastDone } from './LastDonePicker.tsx';
import type { LastDoneChoice } from './LastDonePicker.tsx';
import { BackIcon } from './Icons.tsx';

interface StarterPickerProps {
  existing: readonly Task[];
  profile?: HomeProfile;
  today: string;
  onAdd(tasks: Task[], profile: HomeProfile): void;
}

interface Selection {
  every: number;
  unit: Unit;
  lastDone: LastDoneChoice;
}

type Step = 'home' | 'pick' | 'when';

const presetValue = (every: number, unit: Unit) => `${every}-${unit}`;

export function isStarterAdded(starter: Starter, tasks: readonly Task[]): boolean {
  const name = starter.name.toLowerCase();
  return tasks.some((task) => task.starterId === starter.id || (!starter.grass && task.name.toLowerCase() === name));
}

/** Three short steps: what the home has, which jobs to track, and when each was last done. */
export function StarterPicker({ existing, profile: savedProfile, today, onAdd }: StarterPickerProps) {
  const [step, setStep] = useState<Step>('home');
  const [features, setFeatures] = useState<Feature[]>(savedProfile?.features ?? []);
  const [grass, setGrass] = useState<Grass | undefined>(savedProfile?.grass);
  const [zip, setZip] = useState(savedProfile?.zip ?? '');
  const [zone, setZone] = useState<string | undefined>(savedProfile?.zone);
  const [zoneStatus, setZoneStatus] = useState<'idle' | 'loading' | 'found' | 'unknown'>(savedProfile?.zone ? 'found' : 'idle');

  useEffect(() => {
    if (!isZip(zip)) {
      setZone(undefined);
      setZoneStatus('idle');
      return;
    }
    let current = true;
    setZoneStatus('loading');
    zoneForZip(zip)
      .then((found) => {
        if (!current) return;
        setZone(found ?? undefined);
        setZoneStatus(found ? 'found' : 'unknown');
      })
      .catch(() => {
        if (current) setZoneStatus('unknown');
      });
    return () => {
      current = false;
    };
  }, [zip]);
  const [showErrors, setShowErrors] = useState(false);
  const [selected, setSelected] = useState<Record<string, Selection>>({});

  const profile: HomeProfile = useMemo(() => {
    const p: HomeProfile = { features };
    if (features.includes('lawn') && grass) p.grass = grass;
    if (features.includes('lawn') && isZip(zip)) {
      p.zip = zip;
      if (zone) p.zone = zone;
    }
    return p;
  }, [features, grass, zip, zone]);
  const available = useMemo(() => STARTERS.filter((starter) => starterApplies(starter, profile)), [profile]);
  const chosen = available.filter((starter) => selected[starter.id]);
  const count = chosen.length;

  function toggleFeature(feature: Feature) {
    setFeatures((current) => (current.includes(feature) ? current.filter((f) => f !== feature) : [...current, feature]));
  }

  function goToPick() {
    // Keep earlier choices that still apply and check everything tied to what the home has.
    setSelected((current) => {
      const next: Record<string, Selection> = {};
      for (const starter of STARTERS) {
        if (!starterApplies(starter, profile) || isStarterAdded(starter, existing)) continue;
        if (current[starter.id]) next[starter.id] = current[starter.id];
        else if (starterPreselected(starter, profile)) next[starter.id] = { every: starter.every, unit: starter.unit, lastDone: NOT_SURE };
      }
      return next;
    });
    setStep('pick');
  }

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

  function firstDate(starter: Starter): string | undefined {
    const md = seasonMonthDay(starter, profile.zone);
    return md ? nextMonthDay(md.month, md.day, today) : undefined;
  }

  function finish() {
    const missing = chosen.some((starter) => !starter.season && toLastDone(selected[starter.id].lastDone, today) === null);
    if (missing) {
      setShowErrors(true);
      return;
    }
    const now = new Date();
    onAdd(
      chosen.map((starter) => {
        const choice = selected[starter.id];
        return createTask(
          {
            name: starter.name,
            icon: starter.icon,
            every: choice.every,
            unit: choice.unit,
            starterId: starter.id,
            anchorDate: firstDate(starter),
            steps: starter.steps ? [...starter.steps] : undefined,
          },
          starter.season ? { kind: 'unknown' } : (toLastDone(choice.lastDone, today) ?? { kind: 'unknown' }),
          today,
          now,
        );
      }),
      profile,
    );
  }

  if (step === 'home') {
    return (
      <div className="picker">
        <div className="picker-intro">
          <h2 className="picker-title">What does your home have?</h2>
          <p className="muted">This decides which jobs we suggest. Skip anything you don’t have.</p>
        </div>
        <div className="chips feature-chips" role="group" aria-label="Your home has">
          {FEATURES.map((feature) => (
            <button key={feature} type="button" className="chip" aria-pressed={features.includes(feature)} onClick={() => toggleFeature(feature)}>
              {FEATURE_LABELS[feature]}
            </button>
          ))}
        </div>
        {features.includes('lawn') ? (
          <fieldset className="field grass-field">
            <legend className="field-label">What kind of grass?</legend>
            <div className="choice-list">
              {GRASS_TYPES.map((type) => (
                <label key={type} className={`choice${grass === type ? ' is-selected' : ''}`}>
                  <input type="radio" name="grass" checked={grass === type} onChange={() => setGrass(type)} />
                  <span>
                    <span className="choice-title">{GRASS_LABELS[type].title}</span>
                    <span className="muted">{GRASS_LABELS[type].examples}</span>
                  </span>
                </label>
              ))}
              <label className={`choice${!grass ? ' is-selected' : ''}`}>
                <input type="radio" name="grass" checked={!grass} onChange={() => setGrass(undefined)} />
                <span>
                  <span className="choice-title">Not sure</span>
                  <span className="muted">Skip the feeding plan for now</span>
                </span>
              </label>
            </div>
          </fieldset>
        ) : null}
        {features.includes('lawn') ? (
          <div className="field zip-field">
            <label className="field-label" htmlFor="profile-zip">
              ZIP code <span className="optional">optional, for local lawn dates</span>
            </label>
            <input
              id="profile-zip"
              className="input zip-input"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              value={zip}
              placeholder="e.g. 43210"
              onChange={(event) => setZip(event.target.value.replace(/\D/g, '').slice(0, 5))}
            />
            <p className="field-hint" aria-live="polite">
              {zoneStatus === 'loading'
                ? 'Looking up your zone…'
                : zoneStatus === 'found' && zone
                  ? `Zone ${zone} — lawn dates are set for your area. It stays on this device.`
                  : zoneStatus === 'unknown'
                    ? 'No zone data for that ZIP, so typical dates are used.'
                    : 'Without it, lawn dates follow typical mid-US timing.'}
            </p>
          </div>
        ) : null}
        <div className="picker-footer">
          <span className="picker-count">{features.length ? `${features.length} selected` : 'None is fine too'}</span>
          <button type="button" className="button primary" onClick={goToPick}>Continue</button>
        </div>
      </div>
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
          {chosen.map((starter) => {
            const first = firstDate(starter);
            return (
              <li key={starter.id} className="when-row">
                <div className="when-name">
                  <span className="task-icon small" aria-hidden="true">{starter.icon}</span>
                  <span>{starter.name}</span>
                </div>
                {first ? (
                  <p className="muted when-season">Every year around {formatMonthDay(first)} · first on {formatDate(first, today, undefined, true)}</p>
                ) : (
                  <LastDonePicker
                    label={`Last done: ${starter.name}`}
                    today={today}
                    value={selected[starter.id].lastDone}
                    invalid={showErrors && toLastDone(selected[starter.id].lastDone, today) === null}
                    onChange={(lastDone) => update(starter.id, { lastDone })}
                  />
                )}
              </li>
            );
          })}
        </ul>
        {showErrors ? <p className="form-error" role="alert">Pick a date for each task marked “Pick a date”, or choose “Not sure”.</p> : null}
        <div className="picker-footer">
          <button type="button" className="button ghost" onClick={() => setStep('pick')}>
            <BackIcon /> Back
          </button>
          <button type="button" className="button primary" onClick={finish}>
            Start tracking {count} {count === 1 ? 'task' : 'tasks'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="picker">
      <div className="picker-intro">
        <h2 className="picker-title">What should we keep track of?</h2>
        <p className="muted">You can change how often anytime.</p>
      </div>
      {STARTER_GROUPS.map((group) => {
        const starters = available.filter((starter) => starter.group === group);
        if (!starters.length) return null;
        return (
          <section key={group} className="picker-group" aria-label={group}>
            <h3 className="section-label">{group === 'Lawn' && profile.grass ? `Lawn · ${GRASS_LABELS[profile.grass].title.toLowerCase()} grass` : group}</h3>
            <ul className="starter-list">
              {starters.map((starter) => {
                const added = isStarterAdded(starter, existing);
                const selection = selected[starter.id];
                const inputId = `starter-${starter.id}`;
                const first = firstDate(starter);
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
                        {added ? (
                          <span className="starter-meta">Already added</span>
                        ) : first ? (
                          <span className="starter-meta">Every year around {formatMonthDay(first)}</span>
                        ) : !selection ? (
                          <span className="starter-meta">{frequencyLabel(starter.every, starter.unit)}</span>
                        ) : null}
                      </span>
                    </label>
                    {selection && !first ? (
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
        );
      })}
      <div className="picker-footer">
        <button type="button" className="button ghost" onClick={() => setStep('home')}>
          <BackIcon /> Back
        </button>
        {count ? (
          <button type="button" className="button primary" onClick={() => setStep('when')}>
            Continue with {count}
          </button>
        ) : (
          <button type="button" className="button primary" onClick={() => onAdd([], profile)}>
            Done
          </button>
        )}
      </div>
    </div>
  );
}
