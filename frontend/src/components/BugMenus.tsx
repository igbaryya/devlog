import { Tag, X } from 'lucide-react';
import { BugStatusIcon, SeverityIcon } from '@/components/BugIcons';
import { Menu, MenuInput, MenuItem } from '@/components/Menu';
import { StatusIcon } from '@/components/TaskIcons';
import type { BugSeverity, BugStatus, Task } from '@/lib/api';
import { addTags, BUG_STATUSES, bugStatusLabel, MAX_TAGS, SEVERITIES, severityLabel, TAG_MAX_LENGTH } from '@/lib/bugs';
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

/** A bug's tags, each with a way to take it off, and a menu to add one that other bugs have, or a new one. */
export function TagMenu({ tags, known, onChange }: { tags: string[]; known: string[]; onChange: (tags: string[]) => void }) {
  const add = (typed: string) => onChange(addTags(tags, typed));
  const trigger = (
    <button aria-label="Add a tag" className={menuTriggerClass}>
      <Tag size={14} className="shrink-0 text-muted-foreground" />
      {!tags.length && <span className="text-muted-foreground">Add tag</span>}
    </button>
  );

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      {tags.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-0.5 rounded-md bg-muted py-0.5 pr-0.5 pl-1.5 text-xs">
          {tag}
          <button type="button" onClick={() => onChange(tags.filter((t) => t !== tag))} aria-label={`Take off the tag ${tag}`} title="Take off the tag" className="rounded p-0.5 text-muted-foreground hover:text-foreground">
            <X size={11} />
          </button>
        </span>
      ))}
      {tags.length < MAX_TAGS && (
        <Menu label="Add a tag" trigger={trigger}>
          {known.filter((tag) => !tags.includes(tag)).map((tag) => (
            <MenuItem key={tag} onSelect={() => add(tag)}>{tag}</MenuItem>
          ))}
          <MenuInput label="New tag" maxLength={TAG_MAX_LENGTH} onAdd={add} />
        </Menu>
      )}
    </div>
  );
}
