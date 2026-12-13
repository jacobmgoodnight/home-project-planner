import type { ReactNode } from 'react';
import { CalendarIcon, ChartIcon, CoinIcon, DownloadIcon, HomeIcon, InstallIcon, PlusIcon, SparkIcon, UploadIcon } from './Icons.tsx';
import { Sheet } from './Sheet.tsx';

interface MenuSheetProps {
  taskCount: number;
  /** e.g. "3 weeks ago" */
  lastBackup?: string;
  onClose(): void;
  onAddTask(): void;
  onSuggestions(): void;
  onCalendar(): void;
  onHomeInfo(): void;
  onCosts(): void;
  onYear(): void;
  onBackup(): void;
  onRestore(): void;
  onInstall: (() => void) | null;
}

function Item({ icon, title, detail, onClick }: { icon: ReactNode; title: string; detail?: string; onClick(): void }) {
  return (
    <li>
      <button type="button" className="menu-item" onClick={onClick}>
        <span className="menu-icon" aria-hidden="true">{icon}</span>
        <span className="menu-text">
          <span className="menu-title">{title}</span>
          {detail ? <span className="menu-detail">{detail}</span> : null}
        </span>
      </button>
    </li>
  );
}

export function MenuSheet(props: MenuSheetProps) {
  const { taskCount } = props;
  return (
    <Sheet title="Menu" onClose={props.onClose}>
      <ul className="menu">
        <Item icon={<PlusIcon />} title="Add a task" onClick={props.onAddTask} />
        <Item icon={<SparkIcon />} title="Browse suggestions" detail="Air filters, smoke alarms, gutters…" onClick={props.onSuggestions} />
        <Item icon={<CalendarIcon />} title="Add to calendar" detail="Get reminders from your phone’s calendar" onClick={props.onCalendar} />
        <Item icon={<HomeIcon />} title="Home info" detail="Models, warranties, manuals, paint colors" onClick={props.onHomeInfo} />
        <Item icon={<CoinIcon />} title="Costs" detail="What upkeep cost this year" onClick={props.onCosts} />
        <Item icon={<ChartIcon />} title="Your year" detail="What got done, and how on time" onClick={props.onYear} />
      </ul>
      <h3 className="section-label">Your data</h3>
      <ul className="menu">
        <Item
          icon={<DownloadIcon />}
          title="Back up to a file"
          detail={
            taskCount
              ? `Saves all ${taskCount} task${taskCount === 1 ? '' : 's'}, history and photos${props.lastBackup ? ` · last ${props.lastBackup}` : ''}`
              : 'Nothing to back up yet'
          }
          onClick={props.onBackup}
        />
        <Item icon={<UploadIcon />} title="Restore from a file" detail="Replace this device’s tasks with a backup" onClick={props.onRestore} />
        {props.onInstall ? <Item icon={<InstallIcon />} title="Install the app" detail="Open it from your home screen" onClick={props.onInstall} /> : null}
      </ul>
      <p className="fine-print">Your tasks are saved on this device only. Back up now and then, especially before switching phones.</p>
    </Sheet>
  );
}
