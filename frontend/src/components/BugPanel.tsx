import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { BugStatusMenu, SeverityMenu, TagMenu, TaskLinkMenu } from '@/components/BugMenus';
import { ChangelogEditor } from '@/components/ChangelogEditor';
import { DeleteRecord, DescriptionField, HistoryList, TitleField } from '@/components/RecordFields';
import { QuestionList } from '@/components/QuestionList';
import { ReleaseField } from '@/components/ReleaseMenus';
import { PanelLayout, PanelSection, SidePanel } from '@/components/SidePanel';
import { useApi } from '@/hooks/useApi';
import type { BugActions } from '@/hooks/useBugs';
import { useProject } from '@/hooks/useProject';
import { api, type Bug, type Task } from '@/lib/api';
import { iconButtonClass } from '@/lib/formClasses';
import { waitingLabel, waitingQuestions } from '@/lib/questions';
import { formatDateTime, formatShortDay, timeAgo } from '@/lib/time';

type Props = {
  bug: Bug | null;
  tasks: Task[];
  /** The tags of all the bugs, to choose from. */
  tags: string[];
  actions: BugActions;
  onClose: () => void;
};

/** The open bug, beside the list. */
export function BugPanel({ bug, tasks, tags, actions, onClose }: Props) {
  return (
    <SidePanel record={bug} label="Bug details" onClose={onClose}>
      {(shown) => <BugDetails bug={shown} tasks={tasks} tags={tags} actions={actions} onClose={onClose} />}
    </SidePanel>
  );
}

function BugDetails({ bug, tasks, tags, actions, onClose }: Props & { bug: Bug }) {
  const deleted = `“${bug.title}” will be removed from the list. Its history stays, and ${bug.id} won’t be used again. A bug that was dealt with can keep its place as Verified or Won’t Fix.`;
  const waiting = waitingQuestions(bug.questions).length;
  return (
    <PanelLayout id={bug.id} onClose={onClose} tools={<DeleteRecord id={bug.id} label="Delete bug" message={deleted} onDelete={async () => (await actions.remove(bug.id)) && onClose()} />}>
      <div>
        <TitleField text={bug.title} revision={bug.revision} onSave={(title, revision) => actions.update(bug.id, { title, revision })} />
        <Fields bug={bug} tasks={tasks} tags={tags} actions={actions} />
      </div>
      {bug.questions.length > 0 && (
        <PanelSection title="Questions" aside={waiting > 0 && waitingLabel(waiting)}>
          <QuestionList owner={bug} actions={actions} />
        </PanelSection>
      )}
      <PanelSection title="Description">
        <DescriptionField
          text={bug.description}
          revision={bug.revision}
          empty="Add how to make it happen, what should happen, and what happens instead."
          onSave={(description, revision) => actions.update(bug.id, { description, revision })}
        />
      </PanelSection>
      <PanelSection title="Changelog">
        <div className="-mx-2"><ChangelogEditor owner={bug} actions={actions} /></div>
      </PanelSection>
      <PanelSection title="History">
        <History bugId={bug.id} />
      </PanelSection>
    </PanelLayout>
  );
}

function Fields({ bug, tasks, tags, actions }: { bug: Bug; tasks: Task[]; tags: string[]; actions: BugActions }) {
  const { project } = useProject();
  return (
    <dl className="mt-4 grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-y-1 text-sm [&>dt]:text-muted-foreground">
      <dt>Status</dt>
      <dd><BugStatusMenu status={bug.status} onChange={(status) => actions.update(bug.id, { status })} /></dd>
      <dt>Severity</dt>
      <dd><SeverityMenu severity={bug.severity} onChange={(severity) => actions.update(bug.id, { severity })} /></dd>
      <dt>Task</dt>
      <dd className="flex min-w-0 items-center">
        <TaskLinkMenu taskId={bug.task} tasks={tasks} onChange={(task) => actions.update(bug.id, { task })} />
        {bug.task && (
          <Link to={`/${project.slug}/tasks?task=${bug.task}`} aria-label={`Open ${bug.task}`} title={`Open ${bug.task}`} className={iconButtonClass}><ArrowUpRight size={15} /></Link>
        )}
      </dd>
      <dt>Release</dt>
      <dd><ReleaseField releaseId={bug.release} onChange={(release) => actions.update(bug.id, { release })} /></dd>
      <dt>Tags</dt>
      <dd><TagMenu tags={bug.tags} known={tags} onChange={(tags) => actions.update(bug.id, { tags })} /></dd>
      <dt>Reported</dt>
      <dd className="px-2 py-1.5">{formatShortDay(bug.created)}</dd>
      {bug.resolved && (
        <>
          <dt>Resolved</dt>
          <dd className="px-2 py-1.5" title={formatDateTime(bug.resolved)}>{timeAgo(bug.resolved)}</dd>
        </>
      )}
    </dl>
  );
}

function History({ bugId }: { bugId: string }) {
  const { project, version } = useProject();
  const { data } = useApi(() => api.bugs.get(project.slug, bugId), `${bugId}:${version}`);
  return <HistoryList events={data?.history} />;
}
