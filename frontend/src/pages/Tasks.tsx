import { useRef, useState, type Ref } from 'react';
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
import { useOpenRecord } from '@/hooks/useOpenRecord';
import { useProject } from '@/hooks/useProject';
import { shortcutLabel, useShortcut } from '@/hooks/useShortcut';
import { useStoredView } from '@/hooks/useStoredView';
import { useTasks } from '@/hooks/useTasks';
import { filterTasks, NO_FILTER, PRIORITIES, priorityLabel, STATUSES, statusLabel, type TaskFilter, type TaskSort } from '@/lib/tasks';

type View = 'board' | 'list';

const VIEWS: SegmentOption<View>[] = [
  { value: 'board', label: 'Board', icon: <Columns3 size={14} /> },
  { value: 'list', label: 'List', icon: <List size={14} /> },
];

export function Tasks() {
  const { project, version } = useProject();
  const { tasks, groups, actions, error, loading } = useTasks(project.slug, version);
  const { openId, openRecord: openTask, open } = useOpenRecord(tasks, 'task');
  const [view, setView] = useStoredView('devlog-task-view', VIEWS);
  const [filter, setFilter] = useState<TaskFilter>(NO_FILTER);
  const [sort, setSort] = useState<TaskSort | null>(null);
  const [creating, setCreating] = useState(false);
  const search = useRef<HTMLInputElement>(null);

  useShortcut('f', () => {
    search.current?.focus();
    search.current?.select();
  });
  // A browser's tab keeps this one for itself. It gets here when DevLog has a window of its own.
  useShortcut('n', () => setCreating(true));

  // The board's columns are the statuses, so it has no filter for them.
  const shown = filterTasks(tasks, view === 'list' ? filter : { ...filter, status: null });
  const viewProps = { tasks: shown, actions, openId, onOpen: open };

  return (
    <>
      <Page
        title="Tasks"
        ownSearch
        actions={
          <>
            <Filters searchRef={search} filter={filter} onChange={setFilter} withStatus={view === 'list'} />
            <Segmented label="View" value={view} options={VIEWS} onChange={setView} />
            <Button size="md" variant="filled" icon={<Plus />} className="shrink-0" onClick={() => setCreating(true)}>New task</Button>
          </>
        }
      >
        {error && <LoadError message={error} />}
        {loading ? <TextSkeleton /> : (
          <div key={view} className="animate-rise">
            {view === 'board' ? <TaskBoard {...viewProps} /> : <TaskList {...viewProps} allTasks={tasks} sort={sort} onSort={setSort} />}
          </div>
        )}
      </Page>

      <TaskPanel task={openTask} groups={groups} actions={actions} onClose={() => open(null)} />
      <Modal open={creating} title="New task" onClose={() => setCreating(false)}>
        <TaskForm groups={groups} onCancel={() => setCreating(false)} onCreate={async (input) => (await actions.create(input)) && setCreating(false)} />
      </Modal>
    </>
  );
}

type FiltersProps = { searchRef: Ref<HTMLInputElement>; filter: TaskFilter; onChange: (filter: TaskFilter) => void; withStatus: boolean };

function Filters({ searchRef, filter, onChange, withStatus }: FiltersProps) {
  const toggle = <K extends 'priority' | 'status'>(key: K, value: TaskFilter[K]) => onChange({ ...filter, [key]: filter[key] === value ? null : value });
  const status = withStatus ? filter.status : null;
  const active = [filter.priority && priorityLabel(filter.priority), status && statusLabel(status)].filter(Boolean).join(', ');

  return (
    <>
      <SearchField ref={searchRef} size="md" className="min-w-40" aria-label="Search tasks" aria-keyshortcuts="Meta+F Control+F" title={`Search tasks ${shortcutLabel('F')}`} value={filter.search} onValueChange={(search) => onChange({ ...filter, search })} />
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
