import { Menu, MenuItem } from '@/components/Menu';
import { PriorityIcon, StatusIcon } from '@/components/TaskIcons';
import type { TaskPriority, TaskStatus } from '@/lib/api';
import { PRIORITIES, priorityLabel, STATUSES, statusLabel } from '@/lib/tasks';

const triggerClass = 'inline-flex h-8 items-center gap-2 rounded-lg px-2 text-sm transition-colors hover:bg-muted';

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
