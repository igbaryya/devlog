import { useState, type ReactNode } from 'react';
import { Trash2, X } from 'lucide-react';
import { Button, Glass } from 'glisse';
import { Markdown } from '@/components/Markdown';
import { Modal } from '@/components/Modal';
import { SubtaskList } from '@/components/SubtaskList';
import { TaskChangelog } from '@/components/TaskChangelog';
import { GroupMenu, PriorityMenu, StatusMenu } from '@/components/TaskMenus';
import { useApi } from '@/hooks/useApi';
import { useEscape } from '@/hooks/useEscape';
import { useInlineEdit } from '@/hooks/useInlineEdit';
import { useLinger } from '@/hooks/useLinger';
import { useProject } from '@/hooks/useProject';
import type { TaskActions } from '@/hooks/useTasks';
import { api, type Task } from '@/lib/api';
import { iconButtonClass, inputClass } from '@/lib/formClasses';
import { actorLabel, doneSubtasks } from '@/lib/tasks';
import { formatDateTime, formatShortDay, timeAgo } from '@/lib/time';

const SLIDE_MS = 260;

/** The open task, on a sheet of glass that slides in over the right edge. The board behind it stays usable: clicking another card switches to it. */
export function TaskPanel({ task, groups, actions, onClose }: { task: Task | null; groups: string[]; actions: TaskActions; onClose: () => void }) {
  const shown = useLinger(task, SLIDE_MS);
  useEscape(onClose);

  return (
    <aside
      aria-label="Task details"
      inert={!task}
      className={`fixed inset-y-2 right-2 z-30 w-[min(28rem,calc(100%-1rem))] transition-[translate,visibility] duration-[260ms] ease-settle ${task ? '' : 'invisible translate-x-[calc(100%+0.5rem)]'}`}
    >
      {shown && (
        <Glass className="glass-panel h-full rounded-[1.375rem]">
          <TaskDetails key={shown.id} task={shown} groups={groups} actions={actions} onClose={onClose} />
        </Glass>
      )}
    </aside>
  );
}

function TaskDetails({ task, groups, actions, onClose }: { task: Task; groups: string[]; actions: TaskActions; onClose: () => void }) {
  return (
    <div className="flex h-full animate-fade flex-col">
      <header className="flex items-center justify-between gap-2 px-6 pt-4">
        <span className="font-mono text-xs text-muted-foreground">{task.id}</span>
        <div className="flex">
          <DeleteTask task={task} onDelete={async () => (await actions.remove(task.id)) && onClose()} />
          <button type="button" onClick={onClose} aria-label="Close" className={iconButtonClass}><X size={16} /></button>
        </div>
      </header>
      <div className="flex-1 space-y-7 overflow-y-auto px-6 pt-1 pb-10">
        <div>
          <Title task={task} actions={actions} />
          <Fields task={task} groups={groups} actions={actions} />
        </div>
        <Section title="Description">
          <Description task={task} actions={actions} />
        </Section>
        <Section title="Subtasks" aside={task.subtasks.length > 0 && `${doneSubtasks(task)} of ${task.subtasks.length} done`}>
          <div className="-mx-2"><SubtaskList task={task} actions={actions} /></div>
        </Section>
        <Section title="Changelog">
          <div className="-mx-2"><TaskChangelog task={task} actions={actions} /></div>
        </Section>
        <Section title="History">
          <History taskId={task.id} />
        </Section>
      </div>
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 flex items-baseline justify-between text-sm font-medium">
        {title} {aside && <span className="text-xs font-normal text-muted-foreground tabular-nums">{aside}</span>}
      </h3>
      {children}
    </section>
  );
}

function Title({ task, actions }: { task: Task; actions: TaskActions }) {
  const title = useInlineEdit(task.title, task.revision, (text, revision) => actions.update(task.id, { title: text, revision }));
  return (
    <textarea
      rows={1}
      value={title.text}
      onChange={(e) => title.change(e.target.value.replace(/\n/g, ' '))}
      onBlur={() => (title.text.trim() ? title.commit() : title.cancel())}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      aria-label="Title"
      maxLength={300}
      className="-mx-2 field-sizing-content w-[calc(100%+1rem)] resize-none rounded-lg bg-transparent px-2 py-1 text-xl leading-snug font-semibold tracking-tight transition-colors hover:bg-muted/60 focus:bg-muted/60 focus:outline-none"
    />
  );
}

/** Typing a year passes through years like 0002 and 0020, which are valid dates nobody means. */
const isWholeDate = (value: string) => value === '' || value >= '2000';

function Fields({ task, groups, actions }: { task: Task; groups: string[]; actions: TaskActions }) {
  return (
    <dl className="mt-4 grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-y-1 text-sm [&>dt]:text-muted-foreground">
      <dt>Status</dt>
      <dd><StatusMenu status={task.status} onChange={(status) => actions.update(task.id, { status })} /></dd>
      <dt>Priority</dt>
      <dd><PriorityMenu priority={task.priority} onChange={(priority) => actions.update(task.id, { priority })} /></dd>
      <dt>Group</dt>
      <dd><GroupMenu group={task.group} groups={groups} onChange={(group) => actions.update(task.id, { group })} /></dd>
      <dt>Due</dt>
      <dd>
        <input
          type="date"
          aria-label="Due date"
          key={task.due}
          defaultValue={task.due ?? ''}
          onChange={(e) => isWholeDate(e.target.value) && actions.update(task.id, { due: e.target.value || null })}
          className={`h-8 rounded-lg bg-transparent px-2 transition-colors hover:bg-muted ${task.due ? '' : 'text-muted-foreground'}`}
        />
      </dd>
      <dt>Created</dt>
      <dd className="px-2 py-1.5">{formatShortDay(task.created)}</dd>
      {task.completed && (
        <>
          <dt>Finished</dt>
          <dd className="px-2 py-1.5" title={formatDateTime(task.completed)}>{timeAgo(task.completed)}</dd>
        </>
      )}
    </dl>
  );
}

function Description({ task, actions }: { task: Task; actions: TaskActions }) {
  const [writing, setWriting] = useState(false);
  const description = useInlineEdit(task.description, task.revision, async (text, revision) => {
    const saved = await actions.update(task.id, { description: text, revision });
    if (!saved) setWriting(true);
    return saved;
  });

  const finish = (end: () => void) => {
    setWriting(false);
    end();
  };

  if (!writing) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label="Edit description"
        onClick={(e) => !(e.target as HTMLElement).closest('a') && setWriting(true)}
        onKeyDown={(e) => e.key === 'Enter' && setWriting(true)}
        className="-mx-2 cursor-text rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60"
      >
        {task.description ? <Markdown>{description.text}</Markdown> : <p className="text-sm text-muted-foreground">Add what this is about and why it matters.</p>}
      </div>
    );
  }
  return (
    <div className="-mx-2">
      <textarea
        autoFocus
        value={description.text}
        onChange={(e) => description.change(e.target.value)}
        onBlur={() => finish(description.commit)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') finish(description.cancel);
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) e.currentTarget.blur();
        }}
        aria-label="Description"
        className={`${inputClass} field-sizing-content min-h-28 resize-none leading-relaxed`}
      />
      <p className="mt-1.5 px-1 text-xs text-muted-foreground">Markdown works here. Saves when you click away; Esc drops the changes.</p>
    </div>
  );
}

function History({ taskId }: { taskId: string }) {
  const { project, version } = useProject();
  const { data } = useApi(() => api.tasks.get(project.slug, taskId), `${taskId}:${version}`);

  return (
    <ol className="space-y-2.5 text-sm">
      {data?.history.map((event, i) => (
        <li key={`${event.at}-${i}`} className="animate-fade">
          <p className="leading-snug break-words">{event.text}</p>
          <p className="mt-0.5 text-xs text-muted-foreground" title={formatDateTime(event.at)}>{actorLabel(event.actor)}, {timeAgo(event.at)}</p>
        </li>
      ))}
    </ol>
  );
}

function DeleteTask({ task, onDelete }: { task: Task; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAsking(true)} aria-label="Delete task" title="Delete task" className={iconButtonClass}><Trash2 size={15} /></button>
      <Modal open={asking} title={`Delete ${task.id}?`} onClose={() => setAsking(false)}>
        <p className="text-sm leading-relaxed text-muted-foreground">
          “{task.title}”{task.subtasks.length > 0 && ' and its subtasks'} will be removed from the list. Its history stays, and {task.id} won’t be used again.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={() => setAsking(false)}>Cancel</Button>
          <Button destructive onClick={() => { setAsking(false); onDelete(); }}>Delete task</Button>
        </div>
      </Modal>
    </>
  );
}
