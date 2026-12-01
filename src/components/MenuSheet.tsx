import type { ReactNode } from 'react';
import { DownloadIcon, ImportIcon, InstallIcon, PlusIcon, SparkIcon, UploadIcon } from './Icons.tsx';
import { Sheet } from './Sheet.tsx';

interface MenuSheetProps {
  taskCount: number;
  legacyTaskCount: number;
  hasLegacyData: boolean;
  onClose(): void;
  onAddTask(): void;
  onSuggestions(): void;
  onBackup(): void;
  onRestore(): void;
  onImportLegacy(): void;
  onDownloadLegacy(): void;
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
  const { taskCount, legacyTaskCount, hasLegacyData } = props;
  return (
    <Sheet title="Menu" onClose={props.onClose}>
      <ul className="menu">
        <Item icon={<PlusIcon />} title="Add a task" onClick={props.onAddTask} />
        <Item icon={<SparkIcon />} title="Browse suggestions" detail="Air filters, smoke alarms, gutters…" onClick={props.onSuggestions} />
      </ul>
      <h3 className="section-label">Your data</h3>
      <ul className="menu">
        <Item
          icon={<DownloadIcon />}
          title="Back up to a file"
          detail={taskCount ? `Saves all ${taskCount} task${taskCount === 1 ? '' : 's'} and their history` : 'Nothing to back up yet'}
          onClick={props.onBackup}
        />
        <Item icon={<UploadIcon />} title="Restore from a file" detail="Use a backup from this app or the old one" onClick={props.onRestore} />
        {legacyTaskCount > 0 ? (
          <Item
            icon={<ImportIcon />}
            title="Bring over old tasks"
            detail={`${legacyTaskCount} maintenance task${legacyTaskCount === 1 ? '' : 's'} from the previous version`}
            onClick={props.onImportLegacy}
          />
        ) : null}
        {hasLegacyData ? (
          <Item
            icon={<DownloadIcon />}
            title="Download old app data"
            detail="Everything from the previous version, including projects"
            onClick={props.onDownloadLegacy}
          />
        ) : null}
        {props.onInstall ? <Item icon={<InstallIcon />} title="Install the app" detail="Open it from your home screen" onClick={props.onInstall} /> : null}
      </ul>
      <p className="fine-print">Your tasks are saved on this device only. Back up now and then, especially before switching phones.</p>
    </Sheet>
  );
}
