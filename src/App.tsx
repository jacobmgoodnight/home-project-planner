import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { MAX_BACKUP_BYTES, backupFileName, backupJson, parseDataFileText } from './lib/backup.ts';
import { formatDate, formatLongDate } from './lib/dates.ts';
import { calendarFile, calendarFileName, driftedTasks, exportRecord, parseExportRecords } from './lib/calendar.ts';
import type { ExportRecord, ReminderTime } from './lib/calendar.ts';
import { findStarter, seasonMonthDay, seasonalFirstDate, seasonalSuggestion, taskArea } from './lib/starters.ts';
import { addSpares, completeTask, createItem, createTask, emptyData, removeCompletion, setDueDate, sortedHistory, toggleStep, updateCompletion, updateItem, updateTask } from './lib/model.ts';
import { SNOOZE_DAYS, shouldNudgeBackup } from './lib/backup-reminder.ts';
import { addDays } from './lib/dates.ts';
import type { CompletionDetails, HomeData, HomeProfile, ItemDraft, Task } from './lib/model.ts';
import { shoppingList } from './lib/shopping.ts';
import { createSaver } from './lib/saver.ts';
import type { SaveStatus } from './lib/saver.ts';
import { agoLabel, dueLabel, groupTasks, nextMonthDay, untilLabel, viewTask } from './lib/schedule.ts';
import type { TaskView } from './lib/schedule.ts';
import { isIosBrowser, useInstallPrompt, useToday } from './hooks.ts';
import { downloadFile, loadData, readPref, saveData, writePref } from './storage.ts';
import { CalendarSheet } from './components/CalendarSheet.tsx';
import { CostsSheet } from './components/CostsSheet.tsx';
import { HomeInfoList, ItemForm } from './components/HomeInfo.tsx';
import { OrderAhead } from './components/OrderAhead.tsx';
import { CalendarIcon, CloseIcon, DownloadIcon, MoreIcon, PlusIcon, SearchIcon, SparkIcon } from './components/Icons.tsx';
import { YearSheet } from './components/YearSheet.tsx';
import { useUpdateReady } from './updates.ts';
import { MenuSheet } from './components/MenuSheet.tsx';
import { Sheet } from './components/Sheet.tsx';
import { StarterPicker } from './components/StarterPicker.tsx';
import { TaskDetails } from './components/TaskDetails.tsx';
import { TaskForm } from './components/TaskForm.tsx';
import type { TaskFormValues } from './components/TaskForm.tsx';
import { TaskRow } from './components/TaskRow.tsx';
import { ToastContext, ToastOutlet } from './components/Toast.tsx';
import type { ToastMessage } from './components/Toast.tsx';

type Phase = { kind: 'loading' } | { kind: 'ready' } | { kind: 'unreadable'; raw: unknown };

type SheetState =
  | { kind: 'task'; id: string }
  | { kind: 'add' }
  | { kind: 'edit'; id: string }
  | { kind: 'suggestions' }
  | { kind: 'menu' }
  | { kind: 'calendar'; only?: string[] }
  | { kind: 'items' }
  | { kind: 'item'; id?: string; name?: string; icon?: string }
  | { kind: 'costs' }
  | { kind: 'year' }
  | { kind: 'restore'; data: HomeData }
  | null;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const sparesText = (n: number) => plural(n, 'spare', 'spares');

export default function App() {
  const today = useToday();
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [data, setData] = useState<HomeData>(emptyData);
  const dataRef = useRef(data);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ kind: 'idle' });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [installTipHidden, setInstallTipHidden] = useState(() => readPref('install-tip-dismissed') === '1');
  const [reminder, setReminder] = useState<ReminderTime>(() => {
    const saved = readPref('calendar-reminder');
    return saved === 'evening-before' || saved === 'none' ? saved : 'morning';
  });
  const [orderReminders, setOrderReminders] = useState(() => readPref('calendar-order-reminders') !== '0');
  /** What was last added to this device's calendar, per job (a device convenience, not task data). */
  const [calendarRecords, setCalendarRecords] = useState<Record<string, ExportRecord>>(() => parseExportRecords(readPref('calendar-exports')));
  const [driftDismissed, setDriftDismissed] = useState(() => readPref('calendar-drift-dismissed') ?? '');
  const [lastBackup, setLastBackup] = useState(() => readPref('last-backup'));
  const [backupSnoozedUntil, setBackupSnoozedUntil] = useState(() => readPref('backup-snoozed-until'));
  const [seasonalDismissed, setSeasonalDismissed] = useState<string[]>(() => {
    try {
      const value: unknown = JSON.parse(readPref('seasonal-dismissed') ?? '[]');
      return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  });
  /** null = search closed. */
  const [query, setQuery] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState<'due' | 'area'>(() => (readPref('group-by') === 'area' ? 'area' : 'due'));
  const updateReady = useUpdateReady();
  const install = useInstallPrompt();
  const fileInput = useRef<HTMLInputElement>(null);
  /** False when the browser blocks storage (e.g. some private modes): the app still works, unsaved. */
  const [storageBlocked, setStorageBlocked] = useState(false);
  const storageBlockedRef = useRef(false);
  const saver = useMemo(
    () => createSaver<HomeData>((value) => (storageBlockedRef.current ? Promise.resolve() : saveData(value)), setSaveStatus),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await loadData();
        if (cancelled) return;
        if (stored.kind === 'unreadable') {
          setPhase({ kind: 'unreadable', raw: stored.raw });
          return;
        }
        if (stored.kind === 'ok') {
          dataRef.current = stored.data;
          setData(stored.data);
        }
        setPhase({ kind: 'ready' });
      } catch {
        if (!cancelled) {
          storageBlockedRef.current = true;
          setStorageBlocked(true);
          setPhase({ kind: 'ready' });
        }
        return;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (saver.hasUnsavedChanges()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saver]);

  const groups = useMemo(() => groupTasks(data.tasks, today), [data.tasks, today]);
  const toBuy = useMemo(() => shoppingList(data.tasks, today), [data.tasks, today]);
  const drifted = useMemo(() => driftedTasks(data.tasks, calendarRecords, today), [data.tasks, calendarRecords, today]);
  const backupDue = shouldNudgeBackup(data.tasks, { last: lastBackup, snoozedUntil: backupSnoozedUntil }, today);
  const seasonal = useMemo(() => seasonalSuggestion(data.tasks, today, seasonalDismissed), [data.tasks, today, seasonalDismissed]);
  const searching = query !== null && query.trim() !== '';
  const results = useMemo(() => {
    if (!searching) return [];
    const words = query!.toLowerCase().split(/\s+/).filter(Boolean);
    return [...groups.now, ...groups.soon, ...groups.later].filter(({ task }) => {
      const item = data.items.find((i) => i.id === task.itemId);
      const haystack = [task.name, task.notes, task.supply, taskArea(task), item?.name, item?.model, ...(task.steps ?? []).map((step) => step.text)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
  }, [searching, query, groups, data.items]);
  const areaGroups = useMemo(() => {
    const map = new Map<string, TaskView[]>();
    for (const view of [...groups.now, ...groups.soon, ...groups.later]) {
      const area = taskArea(view.task);
      map.set(area, [...(map.get(area) ?? []), view]);
    }
    return [...map.entries()].sort(([a], [b]) => (a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b)));
  }, [groups]);
  const driftKey = drifted.map((task) => `${task.id}:${viewTask(task, today).due}`).sort().join(',');
  const dueCount = groups.now.length;
  const overdueCount = groups.now.filter((view) => view.days < 0).length;

  useEffect(() => {
    document.title = dueCount ? `(${dueCount}) Home Planner` : 'Home Planner';
    const nav = navigator as Navigator & { setAppBadge?: (count?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    try {
      if (dueCount) nav.setAppBadge?.(dueCount).catch(() => {});
      else nav.clearAppBadge?.().catch(() => {});
    } catch {
      // Badges are a nice-to-have on installed apps.
    }
  }, [dueCount]);

  const dismissToast = useCallback(() => setToast(null), []);
  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => setToast({ id: Date.now(), text, tone }), []);

  /** Applies a change, saves it and offers to undo it. */
  const commit = useCallback(
    (next: HomeData, message?: string) => {
      const before = dataRef.current;
      dataRef.current = next;
      setData(next);
      saver.save(next);
      setToast(
        message
          ? {
              id: Date.now(),
              text: message,
              onUndo: () => {
                dataRef.current = before;
                setData(before);
                saver.save(before);
              },
            }
          : null,
      );
    },
    [saver],
  );

  function openTask(id: string) {
    setSheet({ kind: 'task', id });
  }

  function addSeasonal(starterId: string, date: string) {
    const starter = findStarter(starterId);
    if (!starter) return;
    const task = createTask(
      { name: starter.name, icon: starter.icon, every: starter.every, unit: starter.unit, starterId: starter.id, anchorDate: seasonalFirstDate(date, today), steps: [...(starter.steps ?? [])] },
      { kind: 'unknown' },
      today,
    );
    addTasks([task], `Added “${starter.name}” · due ${formatDate(task.anchorDate ?? today, today)}`);
  }

  function snoozeBackup() {
    const until = addDays(today, SNOOZE_DAYS);
    writePref('backup-snoozed-until', until);
    setBackupSnoozedUntil(until);
  }

  function dismissSeasonal(key: string) {
    const next = [...seasonalDismissed, key].slice(-20);
    writePref('seasonal-dismissed', JSON.stringify(next));
    setSeasonalDismissed(next);
  }

  function changeGroupBy(value: 'due' | 'area') {
    writePref('group-by', value);
    setGroupBy(value);
  }

  function changeTask(id: string, change: (task: Task) => Task, message?: (task: Task) => string) {
    const current = dataRef.current;
    const task = current.tasks.find((t) => t.id === id);
    if (!task) return;
    const updated = change(task);
    commit({ ...current, tasks: current.tasks.map((t) => (t.id === id ? updated : t)) }, message?.(updated));
  }

  function addTasks(tasks: Task[], message?: string) {
    if (!tasks.length) return;
    const current = dataRef.current;
    commit(
      { ...current, tasks: [...current.tasks, ...tasks] },
      message ?? (tasks.length === 1 ? `Added “${tasks[0].name}”` : `Added ${tasks.length} tasks`),
    );
    setSheet(null);
  }

  /**
   * Finishes the suggestions flow: saves the home profile, adds the chosen jobs and, when
   * the zone changed, moves existing lawn jobs that still have their suggested date.
   */
  function applySuggestions(tasks: Task[], profile: HomeProfile) {
    const current = dataRef.current;
    const previousZone = current.profile?.zone;
    let moved = 0;
    const existing = current.tasks.map((task) => {
      const starter = findStarter(task.starterId);
      if (profile.zone === previousZone || !starter?.season || !task.anchorDate) return task;
      const before = seasonMonthDay(starter, previousZone);
      const after = seasonMonthDay(starter, profile.zone);
      const anchor = { month: Number(task.anchorDate.slice(5, 7)), day: Number(task.anchorDate.slice(8, 10)) };
      // Leave dates the user picked themselves alone.
      if (!before || !after || before.month !== anchor.month || before.day !== anchor.day) return task;
      if (after.month === before.month && after.day === before.day) return task;
      moved++;
      return updateTask(task, { anchorDate: nextMonthDay(after.month, after.day, today) });
    });
    const parts = [];
    if (tasks.length) parts.push(tasks.length === 1 ? `Added “${tasks[0].name}”` : `Added ${tasks.length} tasks`);
    if (moved) parts.push(`${plural(moved, 'lawn job', 'lawn jobs')} moved to your area’s dates`);
    commit({ ...current, tasks: [...existing, ...tasks], profile }, parts.join(' · ') || 'Home profile saved');
    setSheet(null);
  }

  function markDone(id: string, date = today, details?: CompletionDetails) {
    changeTask(
      id,
      (task) => completeTask(task, date, new Date(), details),
      (task) => {
        const view = viewTask(task, today);
        const base = view.days > 0 ? `“${task.name}” done · next due ${formatDate(view.due, today)}` : `Logged · still ${dueLabel(view, today).toLowerCase()}`;
        return task.spares !== undefined ? `${base} · ${sparesText(task.spares)} left` : base;
      },
    );
  }

  function changeSpares(id: string, change: number, message?: string) {
    changeTask(id, (task) => addSpares(task, change), (task) => message ?? `${sparesText(task.spares ?? 0)} on hand`);
  }

  function saveItem(draft: ItemDraft, id?: string) {
    const current = dataRef.current;
    if (id) {
      const items = current.items.map((item) => (item.id === id ? updateItem(item, draft) : item));
      commit({ ...current, items }, 'Home info saved');
    } else {
      const item = createItem(draft);
      commit({ ...current, items: [...current.items, item] }, `Added “${item.name}”`);
    }
    setSheet({ kind: 'items' });
  }

  function deleteItem(id: string) {
    const current = dataRef.current;
    const item = current.items.find((i) => i.id === id);
    if (!item) return;
    const tasks = current.tasks.map((task) => (task.itemId === id ? updateTask(task, { itemId: '' }) : task));
    commit({ ...current, items: current.items.filter((i) => i.id !== id), tasks }, `Deleted “${item.name}”`);
    setSheet({ kind: 'items' });
  }

  function undoToday(id: string) {
    changeTask(
      id,
      (task) => {
        const entry = sortedHistory(task).find((e) => e.date === today);
        return entry ? removeCompletion(task, entry.id) : task;
      },
      (task) => `“${task.name}” marked not done`,
    );
  }

  function reschedule(id: string, date: string | null) {
    changeTask(
      id,
      (task) => (date ? setDueDate(task, date) : updateTask(task, { dueDate: null })),
      (task) => (date ? `Moved to ${formatDate(date, today, undefined, true)}` : `Back on schedule · due ${formatDate(viewTask(task, today).due, today)}`),
    );
    setSheet(null);
  }

  function deleteTask(id: string) {
    const current = dataRef.current;
    const task = current.tasks.find((t) => t.id === id);
    if (!task) return;
    commit({ ...current, tasks: current.tasks.filter((t) => t.id !== id) }, `Deleted “${task.name}”`);
    setSheet(null);
  }

  function saveForm(values: TaskFormValues, editingId?: string) {
    if (editingId) {
      changeTask(editingId, (task) => updateTask(task, values), () => 'Changes saved');
      setSheet({ kind: 'task', id: editingId });
      return;
    }
    const task = createTask(
      { ...values, anchorDate: values.anchorDate ?? undefined, spares: values.spares ?? undefined, itemId: values.itemId || undefined },
      values.lastDone ?? { kind: 'unknown' },
      today,
    );
    addTasks([task]);
  }

  function backup() {
    const current = dataRef.current;
    if (!current.tasks.length) {
      notify('Add a task first — there’s nothing to back up yet.');
      return;
    }
    downloadFile(backupFileName(today), backupJson(current));
    writePref('last-backup', today);
    setLastBackup(today);
    notify('Backup saved to your downloads');
    setSheet(null);
  }

  function changeReminder(value: ReminderTime) {
    setReminder(value);
    writePref('calendar-reminder', value);
  }

  function changeOrderReminders(value: boolean) {
    setOrderReminders(value);
    writePref('calendar-order-reminders', value ? '1' : '0');
  }

  function exportCalendar(tasks: Task[]) {
    if (!tasks.length) return;
    const appUrl = window.location.origin + window.location.pathname;
    downloadFile(calendarFileName(tasks), calendarFile(tasks, today, { reminder, orderReminders, appUrl }), 'text/calendar');
    const records = { ...calendarRecords };
    for (const task of tasks) records[task.id] = exportRecord(task, today);
    for (const id of Object.keys(records)) if (!dataRef.current.tasks.some((task) => task.id === id)) delete records[id];
    setCalendarRecords(records);
    writePref('calendar-exports', JSON.stringify(records));
    notify(tasks.length === 1 ? 'Calendar event downloaded — open it to add it' : `Calendar file with ${tasks.length} jobs downloaded — open it to add them`);
    setSheet(null);
  }

  async function onFileChosen(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      notify('That file is too large to be a backup.', 'error');
      return;
    }
    let parsed;
    try {
      parsed = parseDataFileText(await file.text());
    } catch {
      notify('That file couldn’t be read.', 'error');
      return;
    }
    if (parsed.kind === 'invalid') notify(parsed.reason, 'error');
    else setSheet({ kind: 'restore', data: parsed.data });
  }

  function openRestore() {
    fileInput.current?.click();
  }

  function dismissInstallTip() {
    writePref('install-tip-dismissed', '1');
    setInstallTipHidden(true);
  }

  if (phase.kind === 'loading') return <div className="app" aria-busy="true" />;

  if (phase.kind === 'unreadable') {
    return (
      <main className="app center-message">
        <h1>We couldn’t read your saved tasks</h1>
        <p className="muted">They’re still on this device, untouched. Download a copy to keep them safe, then you can start fresh.</p>
        <button
          type="button"
          className="button primary"
          onClick={() => downloadFile(`home-project-planner-unreadable-${today}.json`, JSON.stringify(phase.raw, null, 2))}
        >
          Download saved data
        </button>
        <button
          type="button"
          className="button ghost"
          onClick={() => {
            if (window.confirm('Start fresh? Your unreadable saved data will be replaced. Download it first if you might need it.')) {
              commit(emptyData());
              setPhase({ kind: 'ready' });
            }
          }}
        >
          Start fresh
        </button>
      </main>
    );
  }

  const hasTasks = data.tasks.length > 0;
  const nextUp = groups.soon[0] ?? groups.later[0];
  let headline = 'Let’s get set up';
  let subline = 'Choose the jobs you want to remember — we’ll tell you when each one is due.';
  if (hasTasks && dueCount) {
    headline = `${plural(dueCount, 'thing', 'things')} to do`;
    subline = overdueCount ? `${overdueCount} overdue${dueCount > overdueCount ? `, ${dueCount - overdueCount} due today` : ''}` : 'Due today';
  } else if (hasTasks) {
    headline = 'All caught up';
    subline = nextUp ? `Next: ${nextUp.task.name} ${untilLabel(nextUp.due, today)}` : '';
  }

  const sheetTask = sheet && (sheet.kind === 'task' || sheet.kind === 'edit') ? data.tasks.find((t) => t.id === sheet.id) : undefined;
  const sheetOpen = sheet !== null && (sheetTask !== undefined || (sheet.kind !== 'task' && sheet.kind !== 'edit'));

  return (
    <ToastContext.Provider value={{ toast, dismiss: dismissToast }}>
      <div className="app">
        <header className="app-header">
          <div className="header-text">
            <p className="eyebrow">{formatLongDate(today)}</p>
            <h1>{headline}</h1>
            {subline ? <p className="subline">{subline}</p> : null}
          </div>
          <div className="header-actions">
            {data.tasks.length > 4 ? (
              <button
                type="button"
                className="icon-button raised"
                aria-label="Search"
                aria-expanded={query !== null}
                onClick={() => setQuery((current) => (current === null ? '' : null))}
              >
                <SearchIcon />
              </button>
            ) : null}
            {hasTasks ? (
              <button type="button" className="icon-button raised" aria-label="Add a task" onClick={() => setSheet({ kind: 'add' })}>
                <PlusIcon />
              </button>
            ) : null}
            <button type="button" className="icon-button raised" aria-label="Menu" onClick={() => setSheet({ kind: 'menu' })}>
              <MoreIcon />
            </button>
          </div>
        </header>

        {updateReady ? (
          <div className="banner is-info" role="status">
            <SparkIcon />
            <span>A new version of the app is ready.</span>
            <button type="button" className="button small primary" onClick={() => window.location.reload()}>Reload</button>
          </div>
        ) : null}

        {storageBlocked ? (
          <div className="banner is-error" role="alert">
            <span>This browser isn’t letting the app save (private browsing can do this). Changes will be lost when you close the page.</span>
          </div>
        ) : null}

        {saveStatus.kind === 'error' ? (
          <div className="banner is-error" role="alert">
            <span>Your last change couldn’t be saved on this device.</span>
            <button type="button" className="button small" onClick={() => saver.retry()}>Try again</button>
          </div>
        ) : null}

        {hasTasks ? (
          <main>
            {query !== null ? (
              <div className="search-row">
                <SearchIcon />
                <input
                  className="input search-input"
                  type="search"
                  autoFocus
                  value={query}
                  placeholder="Search jobs, supplies, areas…"
                  aria-label="Search jobs"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') setQuery(null);
                  }}
                />
                <button type="button" className="button small ghost" onClick={() => setQuery(null)}>Done</button>
              </div>
            ) : null}
            {searching ? (
              results.length ? (
                <TaskSection id="results" title="Results" views={results} today={today} onOpen={openTask} onDone={markDone} onUndoToday={undoToday} />
              ) : (
                <p className="muted empty-search">No jobs match “{query}”.</p>
              )
            ) : (
              <>
                {drifted.length && driftKey !== driftDismissed ? (
                  <div className="banner is-info calendar-banner">
                    <CalendarIcon />
                    <span>
                      {drifted.length === 1 ? `“${drifted[0].name}” moved` : `${drifted.length} jobs moved`} since you added {drifted.length === 1 ? 'it' : 'them'} to your calendar.
                    </span>
                    <button type="button" className="button small primary" onClick={() => setSheet({ kind: 'calendar', only: drifted.map((task) => task.id) })}>
                      Update
                    </button>
                    <button
                      type="button"
                      className="icon-button subtle"
                      aria-label="Dismiss"
                      onClick={() => {
                        setDriftDismissed(driftKey);
                        writePref('calendar-drift-dismissed', driftKey);
                      }}
                    >
                      <CloseIcon width={16} height={16} />
                    </button>
                  </div>
                ) : null}
                {seasonal ? (
                  <div className="seasonal-card">
                    <span className="task-icon" aria-hidden="true">{seasonal.starter.icon}</span>
                    <span className="seasonal-text">
                      <span className="task-name">{seasonal.starter.name} checklist</span>
                      <span className="task-meta">
                        {seasonal.starter.steps?.length} quick checks · around {formatDate(seasonal.date, today)}
                      </span>
                    </span>
                    <span className="seasonal-actions">
                      <button type="button" className="button small primary" onClick={() => addSeasonal(seasonal.starter.id, seasonal.date)}>Add</button>
                      <button
                        type="button"
                        className="icon-button subtle"
                        aria-label={`Not this year: ${seasonal.starter.name}`}
                        onClick={() => dismissSeasonal(`${seasonal.starter.id}:${today.slice(0, 4)}`)}
                      >
                        <CloseIcon width={16} height={16} />
                      </button>
                    </span>
                  </div>
                ) : null}
                {backupDue ? (
                  <div className="banner is-info backup-banner">
                    <DownloadIcon />
                    <span>
                      Back up your {plural(data.tasks.length, 'job', 'jobs')}? {lastBackup ? `Last backup ${agoLabel(lastBackup, today)}.` : 'They’re only on this phone.'}
                    </span>
                    <span className="banner-actions">
                      <button type="button" className="button small ghost" onClick={snoozeBackup}>Later</button>
                      <button type="button" className="button small primary" onClick={backup}>Back up</button>
                    </span>
                  </div>
                ) : null}
                <OrderAhead
                  entries={toBuy}
                  today={today}
                  onOpen={(id) => setSheet({ kind: 'task', id })}
                  onGotIt={(id) => changeSpares(id, 1, 'Marked as bought · 1 spare on hand')}
                />
                {data.tasks.length > 3 ? (
                  <div className="view-toggle" role="group" aria-label="Group jobs">
                    <button type="button" className="chip small" aria-pressed={groupBy === 'due'} onClick={() => changeGroupBy('due')}>By date</button>
                    <button type="button" className="chip small" aria-pressed={groupBy === 'area'} onClick={() => changeGroupBy('area')}>By area</button>
                  </div>
                ) : null}
                {groupBy === 'area' ? (
                  areaGroups.map(([area, views], index) => (
                    <TaskSection key={area} id={`area-${index}`} title={area} views={views} today={today} onOpen={openTask} onDone={markDone} onUndoToday={undoToday} />
                  ))
                ) : (
                  <>
                    <TaskSection id="due-now" title="Due now" views={groups.now} today={today} onOpen={openTask} onDone={markDone} onUndoToday={undoToday} />
                    <TaskSection id="coming-up" title="Coming up" views={groups.soon} today={today} onOpen={openTask} onDone={markDone} onUndoToday={undoToday} />
                    <TaskSection id="later" title="Later" views={groups.later} today={today} onOpen={openTask} onDone={markDone} onUndoToday={undoToday} />
                  </>
                )}
              </>
            )}
            <div className="list-actions">
              <button type="button" className="button secondary" onClick={() => setSheet({ kind: 'add' })}>
                <PlusIcon /> Add a task
              </button>
              <button type="button" className="button ghost" onClick={() => setSheet({ kind: 'suggestions' })}>
                <SparkIcon /> Suggestions
              </button>
            </div>
            {!installTipHidden && isIosBrowser() ? (
              <aside className="install-tip">
                <span className="install-tip-icon" aria-hidden="true">📲</span>
                <p>
                  <strong>Add it to your Home Screen.</strong> In Safari, tap Share, then “Add to Home Screen”. It opens like an app and keeps your tasks safe from Safari’s automatic cleanup of unused websites.
                </p>
                <button type="button" className="icon-button subtle" aria-label="Dismiss tip" onClick={dismissInstallTip}>
                  <CloseIcon width={16} height={16} />
                </button>
              </aside>
            ) : null}
          </main>
        ) : (
          <main className="welcome">
            <StarterPicker existing={data.tasks} profile={data.profile} today={today} onAdd={applySuggestions} />
            <p className="welcome-alt">
              Prefer to start from scratch?{' '}
              <button type="button" className="link-button" onClick={() => setSheet({ kind: 'add' })}>Create your own task</button>
              {' '}or{' '}
              <button type="button" className="link-button" onClick={openRestore}>restore a backup</button>.
            </p>
          </main>
        )}

        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={onFileChosen} />

        {sheet?.kind === 'task' && sheetTask ? (
          <TaskDetails
            key={sheetTask.id}
            view={viewTask(sheetTask, today)}
            item={data.items.find((item) => item.id === sheetTask.itemId)}
            onSpares={(change) => changeSpares(sheetTask.id, change)}
            today={today}
            onClose={() => setSheet(null)}
            onDone={(date, details) => {
              markDone(sheetTask.id, date, details);
              setSheet(null);
            }}
            onReschedule={(date) => reschedule(sheetTask.id, date)}
            onUndoToday={() => undoToday(sheetTask.id)}
            onRemoveEntry={(entryId) => changeTask(sheetTask.id, (task) => removeCompletion(task, entryId), () => 'Removed from history')}
            onEditEntry={(entryId, changes) => changeTask(sheetTask.id, (task) => updateCompletion(task, entryId, changes), () => 'History updated')}
            onToggleStep={(stepId) => changeTask(sheetTask.id, (task) => toggleStep(task, stepId))}
            onOpenItem={() => sheetTask.itemId && setSheet({ kind: 'item', id: sheetTask.itemId })}
            onEdit={() => setSheet({ kind: 'edit', id: sheetTask.id })}
            onAddToCalendar={() => exportCalendar([sheetTask])}
            onDelete={() => deleteTask(sheetTask.id)}
          />
        ) : null}

        {sheet?.kind === 'edit' && sheetTask ? (
          <TaskForm
            task={sheetTask}
            items={data.items}
            today={today}
            onCancel={() => setSheet({ kind: 'task', id: sheetTask.id })}
            onSubmit={(values) => saveForm(values, sheetTask.id)}
          />
        ) : null}

        {sheet?.kind === 'add' ? <TaskForm items={data.items} today={today} onCancel={() => setSheet(null)} onSubmit={(values) => saveForm(values)} /> : null}

        {sheet?.kind === 'suggestions' ? (
          <Sheet title="Suggestions" onClose={() => setSheet(null)} className="picker-sheet">
            <StarterPicker existing={data.tasks} profile={data.profile} today={today} onAdd={applySuggestions} />
          </Sheet>
        ) : null}

        {sheet?.kind === 'menu' ? (
          <MenuSheet
            taskCount={data.tasks.length}
            onClose={() => setSheet(null)}
            onAddTask={() => setSheet({ kind: 'add' })}
            onSuggestions={() => setSheet({ kind: 'suggestions' })}
            onBackup={backup}
            onRestore={() => {
              setSheet(null);
              openRestore();
            }}
            onCalendar={() => setSheet({ kind: 'calendar' })}
            onHomeInfo={() => setSheet({ kind: 'items' })}
            onCosts={() => setSheet({ kind: 'costs' })}
            onYear={() => setSheet({ kind: 'year' })}
            lastBackup={lastBackup ? agoLabel(lastBackup, today) : undefined}
            onInstall={
              install
                ? () => {
                    install();
                    setSheet(null);
                  }
                : null
            }
          />
        ) : null}

        {sheet?.kind === 'calendar' ? (
          <CalendarSheet
            tasks={groups.now.concat(groups.soon, groups.later).map((view) => view.task)}
            reminder={reminder}
            onReminderChange={changeReminder}
            orderReminders={orderReminders}
            onOrderRemindersChange={changeOrderReminders}
            initialSelection={sheet.only}
            onClose={() => setSheet(null)}
            onExport={exportCalendar}
          />
        ) : null}

        {sheet?.kind === 'items' ? (
          <HomeInfoList
            items={data.items}
            tasks={data.tasks}
            today={today}
            onClose={() => setSheet(null)}
            onOpen={(id) => setSheet({ kind: 'item', id })}
            onAdd={(name, icon) => setSheet({ kind: 'item', name, icon })}
          />
        ) : null}

        {sheet?.kind === 'item' ? (
          <ItemForm
            key={sheet.id ?? 'new'}
            item={data.items.find((item) => item.id === sheet.id)}
            initialName={sheet.name}
            initialIcon={sheet.icon}
            linkedJobs={sheet.id ? data.tasks.filter((task) => task.itemId === sheet.id) : []}
            onCancel={() => setSheet({ kind: 'items' })}
            onSave={(draft) => saveItem(draft, sheet.id)}
            onDelete={() => sheet.id && deleteItem(sheet.id)}
          />
        ) : null}

        {sheet?.kind === 'costs' ? <CostsSheet tasks={data.tasks} today={today} onClose={() => setSheet(null)} /> : null}

        {sheet?.kind === 'year' ? (
          <YearSheet tasks={data.tasks} today={today} onClose={() => setSheet(null)} onCosts={() => setSheet({ kind: 'costs' })} />
        ) : null}

        {sheet?.kind === 'restore' ? (
          <Sheet
            title="Restore this backup?"
            onClose={() => setSheet(null)}
            footer={
              <>
                <button type="button" className="button ghost" onClick={() => setSheet(null)}>Cancel</button>
                <button
                  type="button"
                  className="button primary"
                  onClick={() => {
                    commit(sheet.data, `Restored ${plural(sheet.data.tasks.length, 'task', 'tasks')}`);
                    setSheet(null);
                  }}
                >
                  {hasTasks ? 'Replace my tasks' : 'Restore'}
                </button>
              </>
            }
          >
            <p>
              This backup has {plural(sheet.data.tasks.length, 'task', 'tasks')}.
              {hasTasks ? ` It will replace the ${plural(data.tasks.length, 'task', 'tasks')} on this device.` : ''}
            </p>
            {hasTasks ? (
              <button type="button" className="link-button" onClick={backup}>Back up my current tasks first</button>
            ) : null}
          </Sheet>
        ) : null}

        {sheetOpen ? null : <ToastOutlet />}
      </div>
    </ToastContext.Provider>
  );
}

interface TaskSectionProps {
  id: string;
  title: string;
  views: TaskView[];
  today: string;
  onOpen(id: string): void;
  onDone(id: string): void;
  onUndoToday(id: string): void;
}

function TaskSection({ id, title, views, today, onOpen, onDone, onUndoToday }: TaskSectionProps) {
  if (!views.length) return null;
  return (
    <section className="task-section" aria-labelledby={id}>
      <h2 className="section-label" id={id}>
        {title} <span className="count">{views.length}</span>
      </h2>
      <ul className="task-list">
        {views.map((view) => (
          <TaskRow
            key={view.task.id}
            view={view}
            today={today}
            onOpen={() => onOpen(view.task.id)}
            onDone={() => onDone(view.task.id)}
            onUndoToday={() => onUndoToday(view.task.id)}
          />
        ))}
      </ul>
    </section>
  );
}
