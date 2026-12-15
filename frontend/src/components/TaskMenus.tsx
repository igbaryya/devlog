import { useState, type KeyboardEvent } from 'react';
import { Folder } from 'lucide-react';
import { Menu, MenuItem } from '@/components/Menu';
import { PriorityIcon, StatusIcon } from '@/components/TaskIcons';
import type { TaskPriority, TaskStatus } from '@/lib/api';
import { inputClass } from '@/lib/formClasses';
import { closePopover } from '@/lib/popover';
import { GROUP_MAX_LENGTH, PRIORITIES, priorityLabel, STATUSES, statusLabel } from '@/lib/tasks';

const triggerClass = 'inline-flex h-8 max-w-full items-center gap-2 rounded-lg px-2 text-sm transition-colors hover:bg-muted';

export function StatusMenu({ status, onChange }: { status: TaskStatus; onChange: (status: TaskStatus) => void }) {
  return (
    <Menu label={`Status: ${statusLabel(status)}`} trigger={<button className={triggerClass}><StatusIcon status={status} /> {statusLabel(status)}</button>}>
      {STATUSES.map(({ value, label }) => (
        <MenuItem key={value} icon={<StatusIcon status={value} />} selected={value === status} onSelect={() => onChange(value)}>{label}</MenuItem>
      ))}
    </Menu>
  );
}

export function PriorityMenu({ priority, onChange }: { priority: TaskPriority; onChange: (priority: TaskPriority) => void }) {
  return (
    <Menu label={`Priority: ${priorityLabel(priority)}`} trigger={<button className={triggerClass}><PriorityIcon priority={priority} /> {priorityLabel(priority)}</button>}>
      {PRIORITIES.map(({ value, label }) => (
        <MenuItem key={value} icon={<PriorityIcon priority={value} />} selected={value === priority} onSelect={() => onChange(value)}>{label}</MenuItem>
      ))}
    </Menu>
  );
}

/** The groups there are, and a field to start another one. */
export function GroupMenu({ group, groups, onChange }: { group: string; groups: string[]; onChange: (group: string) => void }) {
  return (
    <Menu label={`Group: ${group}`} trigger={<button className={triggerClass}><Folder size={14} className="shrink-0 text-muted-foreground" /> <span className="truncate">{group}</span></button>}>
      {groups.map((name) => (
        <MenuItem key={name} selected={name === group} onSelect={() => onChange(name)}>{name}</MenuItem>
      ))}
      <NewGroup onAdd={onChange} />
    </Menu>
  );
}

function NewGroup({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState('');

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    // In the form for a new task, Enter would create the task.
    event.preventDefault();
    if (!name.trim()) return;
    closePopover(event.currentTarget);
    setName('');
    onAdd(name.trim());
  };

  return (
    <input
      value={name}
      onChange={(e) => setName(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder="New group"
      aria-label="New group"
      maxLength={GROUP_MAX_LENGTH}
      className={`${inputClass} mt-1`}
    />
  );
}
