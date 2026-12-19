import { BugStatusIcon, SeverityIcon } from '@/components/BugIcons';
import { Menu, MenuItem } from '@/components/Menu';
import { StatusIcon } from '@/components/TaskIcons';
import type { BugSeverity, BugStatus, Task } from '@/lib/api';
import { BUG_STATUSES, bugStatusLabel, SEVERITIES, severityLabel } from '@/lib/bugs';
import { menuTriggerClass } from '@/lib/formClasses';

export function BugStatusMenu({ status, onChange }: { status: BugStatus; onChange: (status: BugStatus) => void }) {
  return (
    <Menu label={`Status: ${bugStatusLabel(status)}`} trigger={<button className={menuTriggerClass}><BugStatusIcon status={status} /> {bugStatusLabel(status)}</button>}>
      {BUG_STATUSES.map(({ value, label }) => (
        <MenuItem key={value} icon={<BugStatusIcon status={value} />} selected={value === status} onSelect={() => onChange(value)}>{label}</MenuItem>
      ))}
    </Menu>
  );
}

export function SeverityMenu({ severity, onChange }: { severity: BugSeverity; onChange: (severity: BugSeverity) => void }) {
  return (
    <Menu label={`Severity: ${severityLabel(severity)}`} trigger={<button className={menuTriggerClass}><SeverityIcon severity={severity} /> {severityLabel(severity)}</button>}>
      {SEVERITIES.map(({ value, label }) => (
        <MenuItem key={value} icon={<SeverityIcon severity={value} />} selected={value === severity} onSelect={() => onChange(value)}>{label}</MenuItem>
      ))}
    </Menu>
  );
}

/** The task a bug belongs to: one still to be done, the one it is in already, or none. */
export function TaskLinkMenu({ taskId, tasks, onChange }: { taskId: string | null; tasks: Task[]; onChange: (taskId: string | null) => void }) {
  const linked = tasks.find((task) => task.id === taskId);
  const choices = tasks.filter((task) => task.status !== 'done' || task.id === taskId);
  const trigger = (
    <button className={menuTriggerClass}>
      {linked && <StatusIcon status={linked.status} />}
      <span className={`truncate ${taskId ? '' : 'text-muted-foreground'}`}>{linked?.title ?? taskId ?? 'None'}</span>
    </button>
  );

  return (
    <Menu label={`Task: ${taskId ?? 'none'}`} trigger={trigger}>
      <MenuItem selected={!taskId} onSelect={() => onChange(null)}>No task</MenuItem>
      {choices.map((task) => (
        <MenuItem key={task.id} icon={<StatusIcon status={task.status} />} selected={task.id === taskId} onSelect={() => onChange(task.id)}>
          <span className="mr-1.5 font-mono text-xs text-muted-foreground">{task.id}</span>{task.title}
        </MenuItem>
      ))}
    </Menu>
  );
}
