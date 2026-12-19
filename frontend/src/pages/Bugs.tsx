import { useRef, useState, type Ref } from 'react';
import { Plus, SlidersHorizontal } from 'lucide-react';
import { Button, SearchField } from 'glisse';
import { SeverityIcon } from '@/components/BugIcons';
import { BugForm } from '@/components/BugForm';
import { BugList } from '@/components/BugList';
import { BugPanel } from '@/components/BugPanel';
import { Menu, MenuItem } from '@/components/Menu';
import { Modal } from '@/components/Modal';
import { Page } from '@/components/Page';
import { LoadError, TextSkeleton } from '@/components/Skeleton';
import { useApi } from '@/hooks/useApi';
import { useBugs } from '@/hooks/useBugs';
import { useOpenRecord } from '@/hooks/useOpenRecord';
import { useProject } from '@/hooks/useProject';
import { shortcutLabel, useShortcut } from '@/hooks/useShortcut';
import { api } from '@/lib/api';
import { filterBugs, NO_BUG_FILTER, SEVERITIES, severityLabel, type BugFilter } from '@/lib/bugs';

export function Bugs() {
  const { project, version } = useProject();
  const { bugs, actions, error, loading } = useBugs(project.slug, version);
  const { data: tasks } = useApi(() => api.tasks.list(project.slug), `tasks:${version}`);
  const { openId, openRecord: openBug, open } = useOpenRecord(bugs, 'bug');
  const [filter, setFilter] = useState<BugFilter>(NO_BUG_FILTER);
  const [reporting, setReporting] = useState(false);
  const search = useRef<HTMLInputElement>(null);

  useShortcut('f', () => {
    search.current?.focus();
    search.current?.select();
  });
  useShortcut('n', () => setReporting(true));

  const shown = filterBugs(bugs, filter);

  return (
    <>
      <Page
        title="Bugs"
        ownSearch
        actions={
          <>
            <Filters searchRef={search} filter={filter} onChange={setFilter} />
            <Button size="md" variant="filled" icon={<Plus />} className="shrink-0" onClick={() => setReporting(true)}>Report bug</Button>
          </>
        }
      >
        {error && <LoadError message={error} />}
        {loading && <TextSkeleton />}
        {!loading && !error && (shown.length ? <BugList bugs={shown} actions={actions} openId={openId} onOpen={open} /> : <NoBugs filtered={bugs.length > 0} />)}
      </Page>

      <BugPanel bug={openBug} tasks={tasks ?? []} actions={actions} onClose={() => open(null)} />
      <Modal open={reporting} title="Report a bug" onClose={() => setReporting(false)}>
        <BugForm tasks={tasks ?? []} onCancel={() => setReporting(false)} onCreate={async (input) => (await actions.create(input)) && setReporting(false)} />
      </Modal>
    </>
  );
}

function NoBugs({ filtered }: { filtered: boolean }) {
  return (
    <div className="pane border-dashed px-6 py-16 text-center">
      <p className="font-serif text-xl">{filtered ? 'No bug matches' : 'No bugs reported'}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {filtered ? 'Try other words, or another severity.' : 'Your agents report what they find and don’t fix. You can report one yourself.'}
      </p>
    </div>
  );
}

type FiltersProps = { searchRef: Ref<HTMLInputElement>; filter: BugFilter; onChange: (filter: BugFilter) => void };

function Filters({ searchRef, filter, onChange }: FiltersProps) {
  return (
    <>
      <SearchField ref={searchRef} size="md" className="min-w-40" aria-label="Search bugs" aria-keyshortcuts="Meta+F Control+F" title={`Search bugs ${shortcutLabel('F')}`} value={filter.search} onValueChange={(search) => onChange({ ...filter, search })} />
      <Menu label="Filter" trigger={<Button size="md" icon={<SlidersHorizontal />} tint={filter.severity ? 'var(--color-primary)' : undefined}>{filter.severity ? severityLabel(filter.severity) : 'Filter'}</Button>}>
        <p className="px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">Severity</p>
        {SEVERITIES.map(({ value, label }) => (
          <MenuItem key={value} keepOpen icon={<SeverityIcon severity={value} />} selected={filter.severity === value} onSelect={() => onChange({ ...filter, severity: filter.severity === value ? null : value })}>{label}</MenuItem>
        ))}
      </Menu>
    </>
  );
}
