import type { LegacyConversion } from '../lib/legacy.ts';
import { frequencyLabel } from '../lib/schedule.ts';
import { DownloadIcon } from './Icons.tsx';
import { Sheet } from './Sheet.tsx';

interface LegacyImportProps {
  conversion: LegacyConversion;
  /** "device" = found in this browser, "file" = from a chosen backup file. */
  source: 'device' | 'file';
  onClose(): void;
  onImport(): void;
  onDownloadOriginal?: () => void;
}

const PREVIEW = 8;

export function LegacyImport({ conversion, source, onClose, onImport, onDownloadOriginal }: LegacyImportProps) {
  const { tasks, usageOnly, alreadyImported, projects, equipment, unreadable } = conversion;
  const count = tasks.length;
  const notes: string[] = [];
  if (alreadyImported) notes.push(`${alreadyImported} already brought over.`);
  if (usageOnly.length) {
    const one = usageOnly.length === 1;
    notes.push(`${usageOnly.length} task${one ? '' : 's'} tracked by hours or miles (${usageOnly.join(', ')}) ${one ? 'isn’t' : 'aren’t'} supported yet.`);
  }
  if (unreadable) notes.push(`${unreadable} task${unreadable === 1 ? '' : 's'} couldn’t be read.`);
  if (projects || equipment) {
    const parts = [projects ? `${projects} project${projects === 1 ? '' : 's'}` : '', equipment ? `${equipment} equipment record${equipment === 1 ? '' : 's'}` : '']
      .filter(Boolean)
      .join(' and ');
    const single = projects + equipment === 1;
    notes.push(`Your ${parts} ${single ? 'isn’t' : 'aren’t'} in the new app yet, but ${single ? 'it stays' : 'they stay'} saved.`);
  }

  return (
    <Sheet
      title="Bring over your tasks"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button ghost" onClick={onClose}>Not now</button>
          <button type="button" className="button primary" disabled={count === 0} onClick={onImport}>
            {count ? `Bring over ${count} task${count === 1 ? '' : 's'}` : 'Nothing new to bring over'}
          </button>
        </>
      }
    >
      <p>
        {source === 'device'
          ? `We found ${count} maintenance task${count === 1 ? '' : 's'} from the previous version of this app on this device.`
          : `This backup is from the previous version of the app and has ${count} maintenance task${count === 1 ? '' : 's'} to bring over.`}{' '}
        Their history and notes come along.
      </p>
      {count ? (
        <ul className="import-list">
          {tasks.slice(0, PREVIEW).map((task) => (
            <li key={task.id}>
              <span className="task-icon small" aria-hidden="true">{task.icon}</span>
              <span className="import-text">
                <span className="import-name">{task.name}</span>
                <span className="muted">{frequencyLabel(task.every, task.unit)}</span>
              </span>
            </li>
          ))}
          {count > PREVIEW ? <li className="muted">and {count - PREVIEW} more</li> : null}
        </ul>
      ) : null}
      {notes.length ? <p className="fine-print">{notes.join(' ')}</p> : null}
      {source === 'device' ? (
        <p className="fine-print">The old data stays untouched on this device. Photos and receipts aren’t copied.</p>
      ) : null}
      {onDownloadOriginal ? (
        <button type="button" className="link-button" onClick={onDownloadOriginal}>
          <DownloadIcon /> Download a full copy of the old data
        </button>
      ) : null}
    </Sheet>
  );
}
