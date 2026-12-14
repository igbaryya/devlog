import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Columns3, List, Plus, SlidersHorizontal } from 'lucide-react';
import { Button, SearchField } from 'glisse';
import { Menu, MenuItem } from '@/components/Menu';
import { Modal } from '@/components/Modal';
import { Page } from '@/components/Page';
import { Segmented, type SegmentOption } from '@/components/Segmented';
import { LoadError, TextSkeleton } from '@/components/Skeleton';
import { TaskBoard } from '@/components/TaskBoard';
import { TaskForm } from '@/components/TaskForm';
import { PriorityIcon, StatusIcon } from '@/components/TaskIcons';
import { TaskList } from '@/components/TaskList';
import { TaskPanel } from '@/components/TaskPanel';
import { useProject } from '@/hooks/useProject';
import { useTasks } from '@/hooks/useTasks';
import { filterTasks, NO_FILTER, PRIORITIES, priorityLabel, STATUSES, statusLabel, type TaskFilter } from '@/lib/tasks';

type View = 'board' | 'list';

const VIEWS: SegmentOption<View>[] = [
  { value: 'board', label: 'Board', icon: <Columns3 size={14} /> },
  { value: 'list', label: 'List', icon: <List size={14} /> },
];

const VIEW_KEY = 'devlog-task-view';

function readView(): View {
  try { return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'board'; } catch { return 'board'; }
}

export function Tasks() {
  const { project, version } = useProject();
  const { tasks, actions, error, loading } = useTasks(project.slug, version);
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState(readView);
  const [filter, setFilter] = useState<TaskFilter>(NO_FILTER);
  const [creating, setCreating] = useState(false);

  const openId = params.get('task');
  const openTask = tasks.find((task) => task.id === openId) ?? null;
  const open = (id: string | null) => setParams(id && id !== openId ? { task: id } : {}, { replace: true });

  const changeView = (next: View) => {
    setView(next);
    try { localStorage.setItem(VIEW_KEY, next); } catch { /* still applies for this visit */ }
  };

  // The board's columns are the statuses, so it has no filter for them.
  const shown = filterTasks(tasks, view === 'list' ? filter : { ...filter, status: null });
  const viewProps = { tasks: shown, actions, openId, onOpen: open };

  return (
    <>
      <Page
        title="Tasks"
        actions={
          <>
            <Filters filter={filter} onChange={setFilter} withStatus={view === 'list'} />
            <Segmented label="View" value={view} options={VIEWS} onChange={changeView} />
            <Button size="md" variant="filled" icon={<Plus />} className="shrink-0" onClick={() => setCreating(true)}>New task</Button>
          </>
        }
      >
        {error && <LoadError message={error} />}
        {loading ? <TextSkeleton /> : (
          <div key={view} className="animate-rise">
            {view === 'board' ? <TaskBoard {...viewProps} /> : <TaskList {...viewProps} />}
          </div>
        )}
      </Page>

      <TaskPanel task={openTask} actions={actions} onClose={() => open(null)} />
      <Modal open={creating} title="New task" onClose={() => setCreating(false)}>
        <TaskForm onCancel={() => setCreating(false)} onCreate={async (input) => (await actions.create(input)) && setCreating(false)} />
      </Modal>
    </>
  );
}

function Filters({ filter, onChange, withStatus }: { filter: TaskFilter; onChange: (filter: TaskFilter) => void; withStatus: boolean }) {
  const toggle = <K extends 'priority' | 'status'>(key: K, value: TaskFilter[K]) => onChange({ ...filter, [key]: filter[key] === value ? null : value });
  const status = withStatus ? filter.status : null;
  const active = [filter.priority && priorityLabel(filter.priority), status && statusLabel(status)].filter(Boolean).join(', ');

  return (
    <>
      <SearchField size="md" className="min-w-40" aria-label="Search tasks" value={filter.search} onValueChange={(search) => onChange({ ...filter, search })} />
      <Menu label="Filter" trigger={<Button size="md" icon={<SlidersHorizontal />} tint={active ? 'var(--color-primary)' : undefined}>{active || 'Filter'}</Button>}>
        <p className="px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">Priority</p>
        {PRIORITIES.map(({ value, label }) => (
          <MenuItem key={value} keepOpen icon={<PriorityIcon priority={value} />} selected={filter.priority === value} onSelect={() => toggle('priority', value)}>{label}</MenuItem>
        ))}
        {withStatus && <p className="px-2.5 pt-3 pb-1 text-xs text-muted-foreground">Status</p>}
        {withStatus && STATUSES.map(({ value, label }) => (
          <MenuItem key={value} keepOpen icon={<StatusIcon status={value} />} selected={filter.status === value} onSelect={() => toggle('status', value)}>{label}</MenuItem>
        ))}
      </Menu>
    </>
  );
}
