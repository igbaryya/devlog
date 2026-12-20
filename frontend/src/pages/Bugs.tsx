import { useRef, useState, type Ref } from 'react';
import { Plus, SlidersHorizontal, Tag } from 'lucide-react';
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
import { filterBugs, NO_BUG_FILTER, SEVERITIES, severityLabel, tagsIn, type BugFilter } from '@/lib/bugs';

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
  const tags = tagsIn(bugs);
  const filterTag = (tag: string) => setFilter({ ...filter, tag: filter.tag === tag ? null : tag });

  return (
    <>
      <Page
        title="Bugs"
        ownSearch
        actions={
          <>
            <Filters searchRef={search} filter={filter} tags={tags} onChange={setFilter} />
            <Button size="md" variant="filled" icon={<Plus />} className="shrink-0" onClick={() => setReporting(true)}>Report bug</Button>
          </>
        }
      >
        {error && <LoadError message={error} />}
        {loading && <TextSkeleton />}
        {!loading && !error && (shown.length ? <BugList bugs={shown} actions={actions} openId={openId} onOpen={open} tag={filter.tag} onTag={filterTag} /> : <NoBugs filtered={bugs.length > 0} />)}
      </Page>

      <BugPanel bug={openBug} tasks={tasks ?? []} tags={tags} actions={actions} onClose={() => open(null)} />
      <Modal open={reporting} title="Report a bug" onClose={() => setReporting(false)}>
        <BugForm tasks={tasks ?? []} tags={tags} onCancel={() => setReporting(false)} onCreate={async (input) => (await actions.create(input)) && setReporting(false)} />
      </Modal>
    </>
  );
}

function NoBugs({ filtered }: { filtered: boolean }) {
  return (
    <div className="pane border-dashed px-6 py-16 text-center">
      <p className="font-serif text-xl">{filtered ? 'No bug matches' : 'No bugs reported'}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {filtered ? 'Try other words, or another severity or tag.' : 'Your agents report what they find and don’t fix. You can report one yourself.'}
      </p>
    </div>
  );
}

type FiltersProps = { searchRef: Ref<HTMLInputElement>; filter: BugFilter; tags: string[]; onChange: (filter: BugFilter) => void };

/** What the filter button says: the severity and the tag it shows, or Filter. */
const filterLabel = ({ severity, tag }: BugFilter) => [severity && severityLabel(severity), tag].filter(Boolean).join(' · ') || 'Filter';

function Filters({ searchRef, filter, tags, onChange }: FiltersProps) {
  return (
    <>
      <SearchField ref={searchRef} size="md" className="min-w-40" aria-label="Search bugs" aria-keyshortcuts="Meta+F Control+F" title={`Search bugs ${shortcutLabel('F')}`} value={filter.search} onValueChange={(search) => onChange({ ...filter, search })} />
      <Menu label={filter.severity || filter.tag ? `Filter: ${filterLabel(filter)}` : 'Filter'} trigger={<Button size="md" icon={<SlidersHorizontal />} tint={filter.severity || filter.tag ? 'var(--color-primary)' : undefined} className="shrink-0">{filterLabel(filter)}</Button>}>
        <p className="px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">Severity</p>
        {SEVERITIES.map(({ value, label }) => (
          <MenuItem key={value} keepOpen icon={<SeverityIcon severity={value} />} selected={filter.severity === value} onSelect={() => onChange({ ...filter, severity: filter.severity === value ? null : value })}>{label}</MenuItem>
        ))}
        {tags.length > 0 && <p className="px-2.5 pt-2.5 pb-1 text-xs text-muted-foreground">Tag</p>}
        {tags.map((tag) => (
          <MenuItem key={tag} keepOpen icon={<Tag size={14} className="text-muted-foreground" />} selected={filter.tag === tag} onSelect={() => onChange({ ...filter, tag: filter.tag === tag ? null : tag })}>{tag}</MenuItem>
        ))}
      </Menu>
    </>
  );
}
