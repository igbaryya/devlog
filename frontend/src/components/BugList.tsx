import { useRef, useState } from 'react';
import { BugStatusIcon } from '@/components/BugIcons';
import { BugStatusMenu, SeverityMenu } from '@/components/BugMenus';
import { FoldButton } from '@/components/FoldButton';
import { WaitingQuestions } from '@/components/QuestionList';
import { useFlip } from '@/hooks/useFlip';
import type { BugActions } from '@/hooks/useBugs';
import type { Bug, BugStatus } from '@/lib/api';
import { groupBugs, isClosed, type BugGroup } from '@/lib/bugs';
import { formatShortDay } from '@/lib/time';

/** Indented further than the status headers, so the bugs sit under their status. */
const COLUMNS = 'grid grid-cols-[8rem_minmax(0,1fr)_7.5rem_8.5rem_5.5rem] items-center gap-2 pr-3 pl-10';

type Props = {
  bugs: Bug[];
  actions: BugActions;
  openId: string | null;
  onOpen: (id: string) => void;
  /** The tag the list is filtered by, if any. */
  tag: string | null;
  onTag: (tag: string) => void;
};

/** Bugs under their status, the worst first. Those that are done with start folded. */
export function BugList({ bugs, actions, openId, onOpen, tag, onTag }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const [folded, setFolded] = useState<BugStatus[]>(['verified', 'wont-fix']);
  useFlip(list);
  const toggle = (status: BugStatus) => setFolded(folded.includes(status) ? folded.filter((s) => s !== status) : [...folded, status]);

  return (
    <div className="pane overflow-x-auto">
      <div ref={list} className="relative min-w-[46rem]">
        <div className={`${COLUMNS} border-b border-border py-2.5 text-xs font-medium text-muted-foreground`}>
          <span>ID</span>
          <span>Title</span>
          <span className="px-2">Severity</span>
          <span className="px-2">Status</span>
          <span>Reported</span>
        </div>
        {groupBugs(bugs).map((group) => (
          <section key={group.status} aria-label={group.label} className="border-border/70 not-last:border-b">
            <StatusHeader {...group} folded={folded.includes(group.status)} onToggle={() => toggle(group.status)} />
            {!folded.includes(group.status) && group.bugs.map((bug) => <BugRow key={bug.id} bug={bug} actions={actions} open={openId === bug.id} onOpen={() => onOpen(bug.id)} tag={tag} onTag={onTag} />)}
          </section>
        ))}
      </div>
    </div>
  );
}

function StatusHeader({ status, label, bugs, folded, onToggle }: BugGroup & { folded: boolean; onToggle: () => void }) {
  return (
    <div data-flip={`status:${status}`} className={`relative flex items-center gap-2 border-border/70 bg-card px-3 py-2 ${folded ? '' : 'border-b'}`}>
      <FoldButton open={!folded} label={`Bugs that are ${label}`} onToggle={onToggle} className="text-muted-foreground" />
      <BugStatusIcon status={status} />
      <span className={`text-sm font-medium ${isClosed(status) ? 'text-muted-foreground' : ''}`}>{label}</span>
      <span className="text-sm text-muted-foreground tabular-nums">{bugs.length}</span>
    </div>
  );
}

type RowProps = Pick<Props, 'actions' | 'tag' | 'onTag'> & { bug: Bug; open: boolean; onOpen: () => void };

function BugRow({ bug, actions, open, onOpen, tag, onTag }: RowProps) {
  return (
    <div data-flip={bug.id} className={`${COLUMNS} relative border-b border-border/70 bg-card py-1 transition-colors ${open ? 'bg-primary/7' : 'hover:bg-muted/50'}`}>
      <span className="truncate font-mono text-xs text-muted-foreground" title={bug.id}>{bug.id}</span>
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 py-1.5 text-left text-sm">
          <span className={`truncate ${isClosed(bug.status) ? 'text-muted-foreground' : ''}`}>{bug.title}</span>
          <WaitingQuestions questions={bug.questions} />
          {bug.task && <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground" title={`Part of ${bug.task}`}>{bug.task}</span>}
        </button>
        <TagChips tags={bug.tags} active={tag} onTag={onTag} />
      </div>
      <SeverityMenu severity={bug.severity} onChange={(severity) => actions.update(bug.id, { severity })} />
      <BugStatusMenu status={bug.status} onChange={(status) => actions.update(bug.id, { status })} />
      <span className="text-xs text-muted-foreground">{formatShortDay(bug.created)}</span>
    </div>
  );
}

/** How many of a bug's tags its row has room for; the others are counted. */
const SHOWN_TAGS = 3;

/** A bug's tags, the one the list is filtered by first. Each shows only the bugs that have it, or all again when it is that one. */
function TagChips({ tags, active, onTag }: { tags: string[]; active: string | null; onTag: (tag: string) => void }) {
  if (!tags.length) return null;
  const ordered = active && tags.includes(active) ? [active, ...tags.filter((tag) => tag !== active)] : tags;
  const hidden = ordered.slice(SHOWN_TAGS);
  return (
    <span className="flex shrink-0 items-center gap-1">
      {ordered.slice(0, SHOWN_TAGS).map((tag) => (
        <button
          key={tag}
          type="button"
          onClick={() => onTag(tag)}
          aria-pressed={tag === active}
          title={tag === active ? 'Show all bugs again' : `Show the bugs tagged ${tag}`}
          className={`rounded-md px-1.5 py-0.5 text-[11px] transition-colors ${tag === active ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
        >
          {tag}
        </button>
      ))}
      {hidden.length > 0 && <span className="text-[11px] text-muted-foreground" title={hidden.join(', ')}>+{hidden.length}</span>}
    </span>
  );
}
