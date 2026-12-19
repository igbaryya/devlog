import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { Modal, SearchField } from 'glisse';
import { SearchResult } from '@/components/SearchResult';
import { Segmented } from '@/components/Segmented';
import { LoadError } from '@/components/Skeleton';
import type { FoundState } from '@/hooks/useFoundPassage';
import { useSearch } from '@/hooks/useSearch';
import type { SearchKind, SearchResult as Result, SearchResults, TextPiece } from '@/lib/api';
import { passageText, periodLabel, withoutPeriod } from '@/lib/search';

type Scope = 'all' | SearchKind;

type Props = { slug: string; version: number; open: boolean; onClose: () => void };

/** Search over the project's journal, tasks and bugs, on top of any page. What was searched last is still there the next time it opens. */
export function SearchPalette({ slug, version, open, onClose }: Props) {
  const [query, setQuery] = useState('');
  return (
    <Modal open={open} onOpenChange={(next) => !next && onClose()} closeButton={false} size="md" aria-label="Search" className="search-palette">
      {open && <Search slug={slug} version={version} query={query} onQuery={setQuery} onClose={onClose} />}
    </Modal>
  );
}

function Search({ slug, version, query, onQuery, onClose }: Omit<Props, 'open'> & { query: string; onQuery: (query: string) => void }) {
  const navigate = useNavigate();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  /** Enter was pressed before the results were there. */
  const enterWaits = useRef(false);
  const [scope, setScope] = useState<Scope>('all');
  const [active, setActive] = useState(0);
  const { results: found, error, loading } = useSearch(slug, query, scope === 'all' ? undefined : scope, version);
  const results = found?.results ?? [];
  const selected = Math.min(active, results.length - 1);
  const optionId = (index: number) => `${listId}-${index}`;

  useEffect(() => input.current?.select(), []);

  const search = (next: string) => {
    onQuery(next);
    setActive(0);
    enterWaits.current = false;
    input.current?.focus();
  };
  const changeScope = (next: Scope) => {
    setScope(next);
    setActive(0);
    input.current?.focus();
  };
  const openResult = (result: Result, passage = result.passages[0]?.pieces) => {
    onClose();
    if (result.task) navigate(`/${slug}/tasks?task=${result.id}`);
    else if (result.bug) navigate(`/${slug}/bugs?bug=${result.id}`);
    else navigate(`/${slug}/journal/${result.id}`, { state: { passage: passage ? passageText(passage) : '' } satisfies FoundState });
  };
  const openSelected = () => {
    enterWaits.current = loading;
    if (!loading && results[selected]) openResult(results[selected]);
  };
  useEffect(() => {
    if (enterWaits.current && !loading) openSelected();
  });

  const select = (index: number) => {
    setActive(index);
    document.getElementById(optionId(index))?.scrollIntoView({ block: 'nearest' });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && results.length) {
      e.preventDefault();
      select((selected + step + results.length) % results.length);
    }
    if (e.key === 'Enter') openSelected();
    // A search field would only empty itself.
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div className="flex max-h-[min(44rem,78dvh)] flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <SearchField
          ref={input}
          autoFocus
          size="lg"
          className="min-w-56 flex-1"
          placeholder="Search the journal, tasks and bugs"
          value={query}
          onValueChange={search}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={results.length ? optionId(selected) : undefined}
        />
        <Segmented label="Search in" value={scope} options={scopes(found)} onChange={changeScope} />
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain p-2">
        {error && <LoadError message={error} />}
        {!query.trim() && <Hints />}
        {found && <Notes query={query} found={found} onSearch={search} />}
        <ul id={listId} role="listbox" aria-label="Results">
          {results.map((result, i) => (
            <SearchResult key={result.id} id={optionId(i)} result={result} active={i === selected} onActivate={() => setActive(i)} onOpen={(passage: TextPiece[] | undefined) => openResult(result, passage)} />
          ))}
        </ul>
        {found && !results.length && !loading && <NothingFound found={found} scope={scope} onShowAll={() => changeScope('all')} />}
      </div>
    </div>
  );
}

const scopes = (found: SearchResults | null) => [
  { value: 'all' as const, label: 'All' },
  { value: 'journal' as const, label: found?.counts.journal ? `Journal ${found.counts.journal}` : 'Journal' },
  { value: 'task' as const, label: found?.counts.task ? `Tasks ${found.counts.task}` : 'Tasks' },
  { value: 'bug' as const, label: found?.counts.bug ? `Bugs ${found.counts.bug}` : 'Bugs' },
];

/** How the search was read, when that isn't simply the words as typed. */
function Notes({ query, found, onSearch }: { query: string; found: SearchResults; onSearch: (query: string) => void }) {
  const { period, corrected, related, results } = found;
  const incomplete = results.some((result) => result.missing.length > 0);
  if (!period && !corrected.length && !related.length && !incomplete) return null;

  return (
    <div role="status" className="space-y-1.5 px-3 pt-1.5 pb-2 text-xs leading-relaxed text-muted-foreground">
      {period && (
        <button type="button" onClick={() => onSearch(withoutPeriod(query, period))} aria-label={`Search all days, not only ${periodLabel(period)}`} className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 py-1 pr-2 pl-3 font-medium text-primary transition-colors hover:bg-primary/18">
          {periodLabel(period)} <X size={13} />
        </button>
      )}
      {corrected.map(({ typed, used }) => (
        <p key={typed}>Nothing says “{typed}”. Showing results for <Word>{used}</Word>.</p>
      ))}
      {related.map(({ typed, found: wordings }) => (
        <p key={typed}><Word>{typed}</Word> also finds {wordings.join(', ')}.</p>
      ))}
      {incomplete && <p>No day, task or bug has all of these words. These come closest.</p>}
    </div>
  );
}

const Word = ({ children }: { children: ReactNode }) => <span className="font-medium text-foreground">{children}</span>;

function NothingFound({ found, scope, onShowAll }: { found: SearchResults; scope: Scope; onShowAll: () => void }) {
  const elsewhere = scope !== 'all' && Object.values(found.counts).some(Boolean);
  const where = { all: 'in the journal, tasks or bugs', journal: 'in the journal', task: 'in the tasks', bug: 'in the bugs' }[scope];
  return (
    <div className="px-3 py-8 text-center text-sm text-muted-foreground">
      <p>Nothing found {where}{found.period && ` for ${periodLabel(found.period)}`}.</p>
      {elsewhere && <button type="button" onClick={onShowAll} className="mt-2 font-medium text-primary hover:underline">Show what was found elsewhere</button>}
    </div>
  );
}

const HINTS = [
  ['login', 'also finds sign-in, and a typo is fine'],
  ['paypal last week', 'a day, a week or a month narrows it down'],
  ['"build server"', 'quotes find exactly these words'],
];

function Hints() {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 px-3 py-4 text-sm text-muted-foreground">
      {HINTS.map(([example, meaning]) => (
        <div key={example} className="contents">
          <dt className="font-medium text-foreground">{example}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}
