import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FilePenLine, Plus, X } from 'lucide-react';
import { BugStatusIcon } from '@/components/BugIcons';
import { Menu, MenuItem } from '@/components/Menu';
import { QuickAdd } from '@/components/QuickAdd';
import { DeleteRecord, DescriptionField, HistoryList, TitleField } from '@/components/RecordFields';
import { MilestoneMenu, ReleaseStatusMenu } from '@/components/ReleaseMenus';
import { PanelLayout, PanelSection, SidePanel } from '@/components/SidePanel';
import { StatusIcon } from '@/components/TaskIcons';
import { useApi } from '@/hooks/useApi';
import type { BugActions } from '@/hooks/useBugs';
import type { MilestoneActions } from '@/hooks/useMilestones';
import { useProject } from '@/hooks/useProject';
import type { TaskActions } from '@/hooks/useTasks';
import { api, type Bug, type Milestone, type Release, type ReleasePatch, type Task } from '@/lib/api';
import { isBroken } from '@/lib/bugs';
import { iconButtonClass, menuTriggerClass } from '@/lib/formClasses';
import { draftNotes, releasePath, shipped, workIn, type ReleaseWork } from '@/lib/milestones';
import { formatDateTime, formatShortDay, timeAgo } from '@/lib/time';

/** What a release's panel changes: the release, and which tasks and bugs are in it. */
export type ReleasePanelActions = { milestones: MilestoneActions; tasks: TaskActions; bugs: BugActions };

type Props = {
  release: Release | null;
  milestones: Milestone[];
  tasks: Task[];
  bugs: Bug[];
  actions: ReleasePanelActions;
  onClose: () => void;
};

/** The open release, beside its milestone. */
export function ReleasePanel({ release, ...rest }: Props) {
  return (
    <SidePanel record={release} label="Release details" onClose={rest.onClose}>
      {(shown) => <ReleaseDetails release={shown} {...rest} />}
    </SidePanel>
  );
}

function ReleaseDetails({ release, milestones, tasks, bugs, actions, onClose }: Props & { release: Release }) {
  const work = workIn(release.id, tasks, bugs);
  const count = work.tasks.length + work.bugs.length;
  const done = shipped(work);
  const deleted = `“${release.title}” will be removed from its milestone${count ? `, and what is in it stays, in no release` : ''}. Its history stays with the milestone, and ${release.id} won’t be used again.`;
  const update = actions.milestones.updateRelease;

  return (
    <PanelLayout id={release.id} onClose={onClose} tools={<DeleteRecord id={release.id} label="Delete release" message={deleted} onDelete={async () => (await actions.milestones.removeRelease(release.id)) && onClose()} />}>
      <div>
        <TitleField text={release.title} revision={release.revision} onSave={(title, revision) => update(release.id, { title, revision })} />
        <Fields release={release} milestones={milestones} actions={actions.milestones} />
      </div>
      <PanelSection title="Work" aside={count > 0 && `${done.tasks.length + done.bugs.length} of ${count} shipped`}>
        <WorkList release={release} work={work} tasks={tasks} bugs={bugs} actions={actions} />
      </PanelSection>
      <PanelSection title="Release notes" aside={!release.notes && <DraftButton work={work} onDraft={(notes) => update(release.id, { notes, revision: release.revision })} />}>
        <DescriptionField
          text={release.notes}
          revision={release.revision}
          empty="What is different for the people who use it, once it is live."
          onSave={(notes, revision) => update(release.id, { notes, revision })}
        />
      </PanelSection>
      <PanelSection title="History">
        <History releaseId={release.id} />
      </PanelSection>
    </PanelLayout>
  );
}

/** Typing a year passes through years like 0002 and 0020, which are valid dates nobody means. */
const isWholeDate = (value: string) => value === '' || value >= '2000';

const dateClass = (value: string | null) => `h-8 rounded-lg bg-transparent px-2 transition-colors hover:bg-muted ${value ? '' : 'text-muted-foreground'}`;

function Fields({ release, milestones, actions }: { release: Release; milestones: Milestone[]; actions: MilestoneActions }) {
  const { project } = useProject();
  const navigate = useNavigate();
  const update = (patch: ReleasePatch) => actions.updateRelease(release.id, patch);
  // The page follows it to the milestone it was moved to.
  const move = async (milestone: string) => (await update({ milestone })) && navigate(releasePath(project.slug, milestone, release.id), { replace: true });

  return (
    <dl className="mt-4 grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-y-1 text-sm [&>dt]:text-muted-foreground">
      <dt>Status</dt>
      <dd><ReleaseStatusMenu status={release.status} onChange={(status) => update({ status })} /></dd>
      <dt>Version</dt>
      <dd>
        <input
          key={release.version}
          aria-label="Version"
          title="What it is called in production"
          placeholder="v1.0.0"
          maxLength={60}
          defaultValue={release.version ?? ''}
          onBlur={(e) => e.target.value.trim() !== (release.version ?? '') && update({ version: e.target.value.trim() || null })}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="h-8 w-full rounded-lg bg-transparent px-2 font-mono text-[13px] transition-colors placeholder:font-sans placeholder:text-muted-foreground hover:bg-muted focus:bg-muted focus:outline-none"
        />
      </dd>
      <dt>Starts</dt>
      <dd>
        <input type="date" aria-label="Start" key={release.start} defaultValue={release.start ?? ''} max={release.end ?? undefined} onChange={(e) => isWholeDate(e.target.value) && update({ start: e.target.value || null })} className={dateClass(release.start)} />
      </dd>
      <dt>Ends</dt>
      <dd>
        <input type="date" aria-label="End" key={release.end} defaultValue={release.end ?? ''} min={release.start ?? undefined} onChange={(e) => isWholeDate(e.target.value) && update({ end: e.target.value || null })} className={dateClass(release.end)} />
      </dd>
      <dt>Milestone</dt>
      <dd><MilestoneMenu milestoneId={release.milestone} milestones={milestones} onChange={(milestone) => milestone !== release.milestone && move(milestone)} /></dd>
      {release.live && (
        <>
          <dt>Live since</dt>
          <dd className="px-2 py-1.5" title={formatDateTime(release.live)}>{timeAgo(release.live)}</dd>
        </>
      )}
      <dt>Created</dt>
      <dd className="px-2 py-1.5">{formatShortDay(release.created)}</dd>
    </dl>
  );
}

type WorkListProps = { release: Release; work: ReleaseWork; tasks: Task[]; bugs: Bug[]; actions: ReleasePanelActions };

/** The tasks and bugs that ship in it, each with a way to take it out; then a way to put in one that is in no release, or a new task. */
function WorkList({ release, work, tasks, bugs, actions }: WorkListProps) {
  const { project } = useProject();
  const setTask = (id: string, to: string | null) => actions.tasks.update(id, { release: to });
  const setBug = (id: string, to: string | null) => actions.bugs.update(id, { release: to });

  return (
    <div className="-mx-2">
      {!work.tasks.length && !work.bugs.length && <p className="px-2 pb-1 text-sm text-muted-foreground">Nothing in it yet. Agents put their tasks and bugs in it as they plan.</p>}
      <ul>
        {work.tasks.map((task) => (
          <WorkRow key={task.id} id={task.id} title={task.title} to={`/${project.slug}/tasks?task=${task.id}`} icon={<StatusIcon status={task.status} />} onRemove={() => setTask(task.id, null)} />
        ))}
        {work.bugs.map((bug) => (
          <WorkRow key={bug.id} id={bug.id} title={bug.title} to={`/${project.slug}/bugs?bug=${bug.id}`} icon={<BugStatusIcon status={bug.status} />} onRemove={() => setBug(bug.id, null)} />
        ))}
      </ul>
      <AddWork tasks={tasks.filter((task) => !task.release && task.status !== 'done')} bugs={bugs.filter((bug) => !bug.release && isBroken(bug))} onTask={(id) => setTask(id, release.id)} onBug={(id) => setBug(id, release.id)} />
      <QuickAdd label="New task in this release" placeholder="What needs to happen?" onAdd={(title) => actions.tasks.create({ title, release: release.id })} />
    </div>
  );
}

function WorkRow({ id, title, to, icon, onRemove }: { id: string; title: string; to: string; icon: ReactNode; onRemove: () => void }) {
  return (
    <li className="group flex items-center gap-1">
      <Link to={to} className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted">
        <span className="mt-0.5">{icon}</span>
        <span className="min-w-0 flex-1 text-sm leading-snug break-words">{title}</span>
        <span className="mt-0.5 font-mono text-[11px] text-muted-foreground">{id}</span>
      </Link>
      <button type="button" onClick={onRemove} aria-label={`Take ${id} out of the release`} title="Take it out of the release" className={`${iconButtonClass} opacity-0 group-hover:opacity-100 focus-visible:opacity-100`}>
        <X size={14} />
      </button>
    </li>
  );
}

/** Open tasks and broken bugs that aren't in a release yet. */
function AddWork({ tasks, bugs, onTask, onBug }: { tasks: Task[]; bugs: Bug[]; onTask: (id: string) => void; onBug: (id: string) => void }) {
  if (!tasks.length && !bugs.length) return null;
  const trigger = <button className={`${menuTriggerClass} w-full text-muted-foreground hover:text-foreground`}><Plus size={14} /> Put in a task or bug</button>;
  return (
    <Menu label="Put in a task or bug" trigger={trigger}>
      {tasks.length > 0 && <p className="px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">Tasks</p>}
      {tasks.map((task) => (
        <MenuItem key={task.id} icon={<StatusIcon status={task.status} />} onSelect={() => onTask(task.id)}>
          <span className="mr-1.5 font-mono text-xs text-muted-foreground">{task.id}</span>{task.title}
        </MenuItem>
      ))}
      {bugs.length > 0 && <p className="px-2.5 pt-2.5 pb-1 text-xs text-muted-foreground">Bugs</p>}
      {bugs.map((bug) => (
        <MenuItem key={bug.id} icon={<BugStatusIcon status={bug.status} />} onSelect={() => onBug(bug.id)}>
          <span className="mr-1.5 font-mono text-xs text-muted-foreground">{bug.id}</span>{bug.title}
        </MenuItem>
      ))}
    </Menu>
  );
}

/** While there are no notes: a first draft from what the finished work changed, to edit from there. */
function DraftButton({ work, onDraft }: { work: ReleaseWork; onDraft: (notes: string) => void }) {
  const draft = draftNotes(work);
  if (!draft) return null;
  return (
    <button type="button" onClick={() => onDraft(draft)} className="inline-flex items-center gap-1 text-primary transition-colors hover:text-foreground">
      <FilePenLine size={12} /> Draft from the changelog
    </button>
  );
}

function History({ releaseId }: { releaseId: string }) {
  const { project, version } = useProject();
  const { data } = useApi(() => api.releases.get(project.slug, releaseId), `${releaseId}:${version}`);
  return <HistoryList events={data?.history} />;
}
