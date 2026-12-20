import { ChangelogEditor } from '@/components/ChangelogEditor';
import { DeleteRecord, DescriptionField, HistoryList, TitleField } from '@/components/RecordFields';
import { QuestionList } from '@/components/QuestionList';
import { ReleaseField } from '@/components/ReleaseMenus';
import { PanelLayout, PanelSection, SidePanel } from '@/components/SidePanel';
import { SubtaskList } from '@/components/SubtaskList';
import { GroupMenu, PriorityMenu, StatusMenu } from '@/components/TaskMenus';
import { useApi } from '@/hooks/useApi';
import { useProject } from '@/hooks/useProject';
import type { TaskActions } from '@/hooks/useTasks';
import { api, type Task } from '@/lib/api';
import { waitingLabel, waitingQuestions } from '@/lib/questions';
import { doneSubtasks } from '@/lib/tasks';
import { formatDateTime, formatShortDay, timeAgo } from '@/lib/time';

type Props = { task: Task | null; groups: string[]; actions: TaskActions; onClose: () => void };

/** The open task, beside the board or list. */
export function TaskPanel({ task, groups, actions, onClose }: Props) {
  return (
    <SidePanel record={task} label="Task details" onClose={onClose}>
      {(shown) => <TaskDetails task={shown} groups={groups} actions={actions} onClose={onClose} />}
    </SidePanel>
  );
}

function TaskDetails({ task, groups, actions, onClose }: Props & { task: Task }) {
  const deleted = `“${task.title}”${task.subtasks.length > 0 ? ' and its subtasks' : ''} will be removed from the list. Its history stays, and ${task.id} won’t be used again.`;
  const waiting = waitingQuestions(task.questions).length;
  return (
    <PanelLayout id={task.id} onClose={onClose} tools={<DeleteRecord id={task.id} label="Delete task" message={deleted} onDelete={async () => (await actions.remove(task.id)) && onClose()} />}>
      <div>
        <TitleField text={task.title} revision={task.revision} onSave={(title, revision) => actions.update(task.id, { title, revision })} />
        <Fields task={task} groups={groups} actions={actions} />
      </div>
      {task.questions.length > 0 && (
        <PanelSection title="Questions" aside={waiting > 0 && waitingLabel(waiting)}>
          <QuestionList owner={task} actions={actions} />
        </PanelSection>
      )}
      <PanelSection title="Description">
        <DescriptionField
          text={task.description}
          revision={task.revision}
          empty="Add what this is about and why it matters."
          onSave={(description, revision) => actions.update(task.id, { description, revision })}
        />
      </PanelSection>
      <PanelSection title="Subtasks" aside={task.subtasks.length > 0 && `${doneSubtasks(task)} of ${task.subtasks.length} done`}>
        <div className="-mx-2"><SubtaskList task={task} actions={actions} /></div>
      </PanelSection>
      <PanelSection title="Changelog">
        <div className="-mx-2"><ChangelogEditor owner={task} actions={actions} /></div>
      </PanelSection>
      <PanelSection title="History">
        <History taskId={task.id} />
      </PanelSection>
    </PanelLayout>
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
      <dt>Release</dt>
      <dd><ReleaseField releaseId={task.release} onChange={(release) => actions.update(task.id, { release })} /></dd>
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

function History({ taskId }: { taskId: string }) {
  const { project, version } = useProject();
  const { data } = useApi(() => api.tasks.get(project.slug, taskId), `${taskId}:${version}`);
  return <HistoryList events={data?.history} />;
}
