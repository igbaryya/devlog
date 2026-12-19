import type { MouseEvent } from 'react';
import { BugStatusIcon } from '@/components/BugIcons';
import { StatusIcon } from '@/components/TaskIcons';
import type { SearchResult as Result, TextPiece } from '@/lib/api';
import { splitTitle, titleOf } from '@/lib/search';
import { dayName, formatLongDay } from '@/lib/time';

type Props = {
  id: string;
  result: Result;
  active: boolean;
  onActivate: () => void;
  /** With the passage that was clicked, or none for the row itself. */
  onOpen: (passage?: TextPiece[]) => void;
};

/** What a result is, in words. */
const WHAT: Record<Result['kind'], string> = { journal: 'entry', task: 'task', bug: 'bug' };

/** A day, a task or a bug that was found, with the passages it was found by. Journal text is in the journal's typeface. */
export function SearchResult({ id, result, active, onActivate, onOpen }: Props) {
  const { title, passages } = splitTitle(result);
  const named = titleOf(result);
  const openAt = (pieces: TextPiece[]) => (e: MouseEvent) => {
    e.stopPropagation();
    onOpen(pieces);
  };

  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      onMouseMove={active ? undefined : onActivate}
      onClick={() => onOpen()}
      className={`cursor-pointer scroll-my-2 rounded-xl px-3 py-2.5 ${active ? 'bg-primary/10' : ''}`}
    >
      <p className="flex items-center gap-2 text-sm">
        {result.task && <StatusIcon status={result.task.status} />}
        {result.bug && <BugStatusIcon status={result.bug.status} />}
        <span className="min-w-0 truncate font-medium">{named === null ? formatLongDay(result.id) : title ? <Marked pieces={title} /> : named}</span>
        <span className={`shrink-0 text-xs text-muted-foreground ${named === null ? '' : 'font-mono'}`}>{named === null ? dayName(result.id) : result.id}</span>
        {result.missing.length > 0 && <span className="ml-auto shrink-0 text-xs text-muted-foreground">without <s>{result.missing.join(', ')}</s></span>}
      </p>
      {passages.map(({ section, pieces }, i) => (
        <p key={i} onClick={openAt(pieces)} className={`mt-1 line-clamp-2 text-muted-foreground ${named === null ? 'font-serif text-[0.9375rem] leading-snug' : 'pl-5.75 text-[0.8125rem] leading-snug'}`}>
          {section && section !== passages[i - 1]?.section && <span className="mr-2 font-sans text-xs text-muted-foreground/80">{section}</span>}
          <Marked pieces={pieces} />
        </p>
      ))}
      {result.more > 0 && <p className={`mt-1 text-xs text-muted-foreground ${named === null ? '' : 'pl-5.75'}`}>{result.more} more in this {WHAT[result.kind]}</p>}
    </li>
  );
}

const Marked = ({ pieces }: { pieces: TextPiece[] }) =>
  pieces.map(({ text, hit }, i) => (hit ? <mark key={i} className="rounded-[3px] bg-mark px-px text-foreground">{text}</mark> : text));
