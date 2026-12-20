import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Goal, Plus } from 'lucide-react';
import { Button } from 'glisse';
import { GhostScroll } from '@/components/GhostScroll';
import { InlineName } from '@/components/InlineName';
import { MilestoneForm } from '@/components/MilestoneForm';
import { MilestoneJournal } from '@/components/MilestoneJournal';
import { MilestoneList, MilestoneStateBadge, MilestoneWindow } from '@/components/MilestoneList';
import { MilestoneRoad } from '@/components/MilestoneRoad';
import { Modal } from '@/components/Modal';
import { Page } from '@/components/Page';
import { DeleteRecord, DescriptionField, HistoryList } from '@/components/RecordFields';
import { ReleaseForm } from '@/components/ReleaseForm';
import { ReleaseList } from '@/components/ReleaseList';
import { ReleasePanel, type ReleasePanelActions } from '@/components/ReleasePanel';
import { PanelSection } from '@/components/SidePanel';
import { LoadError, TextSkeleton } from '@/components/Skeleton';
import { TaskProgress } from '@/components/TaskProgress';
import { useApi } from '@/hooks/useApi';
import { useBugs } from '@/hooks/useBugs';
import { useMilestones, type MilestoneActions } from '@/hooks/useMilestones';
import { useOpenRecord } from '@/hooks/useOpenRecord';
import { useProject } from '@/hooks/useProject';
import { useShortcut } from '@/hooks/useShortcut';
import { useTasks } from '@/hooks/useTasks';
import { api, type Bug, type Milestone, type MilestoneInput, type Task } from '@/lib/api';
import { tasksOf } from '@/lib/milestones';
import { statusCounts } from '@/lib/tasks';

/** Where the work is going: every milestone on the way to its goal, or one of them with its releases open to plan. */
export function Milestones() {
  const { id } = useParams();
  const { project, version } = useProject();
  const navigate = useNavigate();
  const { milestones, actions, error, loading } = useMilestones(project.slug, version);
  const { tasks, actions: taskActions } = useTasks(project.slug, version);
  const { bugs, actions: bugActions } = useBugs(project.slug, version);
  const { openId, openRecord: openRelease, open } = useOpenRecord(milestones.flatMap((milestone) => milestone.releases), 'release');
  const [creating, setCreating] = useState(false);
  const milestone = milestones.find((m) => m.id === id) ?? null;

  useShortcut('n', () => setCreating(true));

  const createMilestone = async (input: MilestoneInput) => {
    const created = await actions.create(input);
    if (!created) return;
    setCreating(false);
    navigate(`/${project.slug}/milestones/${created.id}`);
  };
  const panelActions: ReleasePanelActions = { milestones: actions, tasks: taskActions, bugs: bugActions };

  return (
    <>
      <Page
        title="Milestones"
        width="max-w-6xl"
        actions={<Button size="md" variant="filled" icon={<Plus />} className="shrink-0" onClick={() => setCreating(true)}>{id ? 'New release' : 'New milestone'}</Button>}
      >
        {error && <LoadError message={error} />}
        {loading && <TextSkeleton lines={8} />}
        {!loading && !error && !id && (milestones.length ? <MilestoneList slug={project.slug} milestones={milestones} tasks={tasks} /> : <NoMilestones />)}
        {!loading && !error && id && (milestone
          ? <MilestoneView key={milestone.id} milestone={milestone} tasks={tasks} bugs={bugs} actions={actions} openId={openId} onOpen={open} />
          : <NotFound slug={project.slug} id={id} />)}
      </Page>

      <ReleasePanel release={openRelease} milestones={milestones} tasks={tasks} bugs={bugs} actions={panelActions} onClose={() => open(null)} />
      <Modal open={creating && !id} title="New milestone" onClose={() => setCreating(false)}>
        <MilestoneForm onCancel={() => setCreating(false)} onCreate={createMilestone} />
      </Modal>
      <Modal open={creating && !!milestone} title={`New release in “${milestone?.title}”`} onClose={() => setCreating(false)}>
        <ReleaseForm milestone={milestone?.id ?? ''} onCancel={() => setCreating(false)} onCreate={async (input) => (await actions.createRelease(input)) && setCreating(false)} />
      </Modal>
    </>
  );
}

type ViewProps = { milestone: Milestone; tasks: Task[]; bugs: Bug[]; actions: MilestoneActions; openId: string | null; onOpen: (id: string | null) => void };

/** One milestone: its goal and the way there, the releases to plan, and how it is going. */
function MilestoneView({ milestone, tasks, bugs, actions, openId, onOpen }: ViewProps) {
  const { project } = useProject();
  return (
    <>
      <Hero milestone={milestone} actions={actions} />
      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-label="Releases">
          <ReleaseList slug={project.slug} releases={milestone.releases} tasks={tasks} bugs={bugs} openId={openId} onOpen={onOpen} />
        </section>
        <div className="pane divide-y divide-border px-6 *:py-6">
          <PanelSection title="Progress"><TaskProgress counts={statusCounts(tasksOf(milestone, tasks))} /></PanelSection>
          <PanelSection title="Journal" aside={milestone.journal.length > 0 && milestone.journal.length}>
            <MilestoneJournal milestone={milestone} onChange={(journal) => actions.update(milestone.id, { journal })} />
          </PanelSection>
          <PanelSection title="History"><History milestone={milestone} /></PanelSection>
        </div>
      </div>
    </>
  );
}

function Hero({ milestone, actions }: { milestone: Milestone; actions: MilestoneActions }) {
  const { project } = useProject();
  const navigate = useNavigate();
  const releases = milestone.releases.length;
  const deleted = `“${milestone.title}”${releases ? ` and its ${releases === 1 ? 'release' : `${releases} releases`}` : ''} will be removed. Tasks and bugs in ${releases === 1 ? 'it' : 'them'} stay, in no release. Its history stays, and ${milestone.id} won’t be used again.`;
  const remove = async () => (await actions.remove(milestone.id)) && navigate(`/${project.slug}/milestones`);

  return (
    <section className="pane px-7 pt-5 pb-4 md:px-10">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <Link to={`/${project.slug}/milestones`} className="inline-flex items-center gap-1 transition-colors hover:text-foreground"><ArrowLeft size={13} /> All milestones</Link>
          <MilestoneStateBadge milestone={milestone} />
          <span className="font-mono text-[11px]">{milestone.id}</span>
          <MilestoneWindow milestone={milestone} />
        </div>
        <DeleteRecord id={milestone.id} label="Delete milestone" message={deleted} onDelete={remove} />
      </div>
      <InlineName
        name={milestone.title}
        label="Title"
        maxLength={300}
        onRename={(title) => actions.update(milestone.id, { title, revision: milestone.revision })}
        className="-mx-2 mt-2 w-[calc(100%+1rem)] rounded-lg px-2 py-1 font-serif text-4xl leading-tight font-semibold tracking-tight hover:bg-muted/60 focus:bg-muted/60"
      />
      <div className="mt-4 flex max-w-3xl gap-3">
        <Goal size={18} className="mt-2 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="mb-0.5 text-[11px] font-semibold tracking-[0.12em] text-primary uppercase">Goal</p>
          <DescriptionField
            text={milestone.goal}
            revision={milestone.revision}
            empty="Say how things are once it is reached, and how you’ll know."
            onSave={(goal, revision) => actions.update(milestone.id, { goal, revision })}
          />
        </div>
      </div>
      <div className="mt-5 border-t border-border pt-2"><MilestoneRoad slug={project.slug} milestone={milestone} /></div>
    </section>
  );
}

/** What happened to the milestone and its releases, newest first; a release's own events start with its title. */
function History({ milestone }: { milestone: Milestone }) {
  const { project, version } = useProject();
  const { data } = useApi(() => api.milestones.get(project.slug, milestone.id), `${milestone.id}:${version}`);
  const titleOf = (id: string) => milestone.releases.find((release) => release.id === id)?.title ?? id;
  const events = data?.history.map((event) => (event.id === milestone.id ? event : { ...event, text: `${titleOf(event.id)}: ${event.text}` }));
  return <GhostScroll height="max-h-96"><HistoryList events={events} /></GhostScroll>;
}

function NoMilestones() {
  return (
    <div className="pane border-dashed px-6 py-16 text-center">
      <p className="font-serif text-xl">No milestones yet</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        A milestone is where the work is going: its goal, and the releases that get there. Plan one here, or ask your agent to, and it puts its tasks and bugs in the releases.
      </p>
    </div>
  );
}

function NotFound({ slug, id }: { slug: string; id: string }) {
  return (
    <div className="pane border-dashed px-6 py-16 text-center">
      <p className="font-serif text-xl">There is no milestone {id}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        It may have been deleted. <Link to={`/${slug}/milestones`} className="text-primary hover:underline">See all milestones</Link>
      </p>
    </div>
  );
}
