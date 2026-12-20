import { Folder } from 'lucide-react';
import { Menu, MenuInput, MenuItem } from '@/components/Menu';
import { PriorityIcon, StatusIcon } from '@/components/TaskIcons';
import type { TaskPriority, TaskStatus } from '@/lib/api';
import { menuTriggerClass } from '@/lib/formClasses';
import { GROUP_MAX_LENGTH, PRIORITIES, priorityLabel, STATUSES, statusLabel } from '@/lib/tasks';

export function StatusMenu({ status, onChange }: { status: TaskStatus; onChange: (status: TaskStatus) => void }) {
  return (
    <Menu label={`Status: ${statusLabel(status)}`} trigger={<button className={menuTriggerClass}><StatusIcon status={status} /> {statusLabel(status)}</button>}>
      {STATUSES.map(({ value, label }) => (
        <MenuItem key={value} icon={<StatusIcon status={value} />} selected={value === status} onSelect={() => onChange(value)}>{label}</MenuItem>
      ))}
    </Menu>
  );
}

export function PriorityMenu({ priority, onChange }: { priority: TaskPriority; onChange: (priority: TaskPriority) => void }) {
  return (
    <Menu label={`Priority: ${priorityLabel(priority)}`} trigger={<button className={menuTriggerClass}><PriorityIcon priority={priority} /> {priorityLabel(priority)}</button>}>
      {PRIORITIES.map(({ value, label }) => (
        <MenuItem key={value} icon={<PriorityIcon priority={value} />} selected={value === priority} onSelect={() => onChange(value)}>{label}</MenuItem>
      ))}
    </Menu>
  );
}

/** The groups there are, and a field to start another one. */
export function GroupMenu({ group, groups, onChange }: { group: string; groups: string[]; onChange: (group: string) => void }) {
  return (
    <Menu label={`Group: ${group}`} trigger={<button className={menuTriggerClass}><Folder size={14} className="shrink-0 text-muted-foreground" /> <span className="truncate">{group}</span></button>}>
      {groups.map((name) => (
        <MenuItem key={name} selected={name === group} onSelect={() => onChange(name)}>{name}</MenuItem>
      ))}
      <MenuInput label="New group" maxLength={GROUP_MAX_LENGTH} onAdd={onChange} />
    </Menu>
  );
}
