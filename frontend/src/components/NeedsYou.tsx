import { Link } from 'react-router-dom';
import { MessageCircleQuestionMark } from 'lucide-react';
import { BugStatusIcon } from '@/components/BugIcons';
import { StatusIcon } from '@/components/TaskIcons';
import type { Need } from '@/lib/api';
import { closePopover } from '@/lib/popover';
import type { OpenedQuestion } from '@/lib/questions';

/** What waits for the developer, in the notifications: each opens its task or bug, at the question for a question. */
export function NeedsYou({ slug, needs }: { slug: string; needs: Need[] }) {
  if (!needs.length) return <p className="px-2.5 pb-2 text-sm text-muted-foreground">Nothing needs you right now.</p>;
  return (
    <ul>
      {needs.map((need) => (
        <li key={need.question?.id ?? `${need.kind}:${need.id}`}>
          <Link
            to={`/${slug}/${need.on}s?${need.on}=${need.id}`}
            state={need.question && ({ question: need.question.id } satisfies OpenedQuestion)}
            onClick={(e) => closePopover(e.currentTarget)}
            className="flex gap-2.5 rounded-[10px] px-2.5 py-2 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
          >
            <span className="mt-0.5"><NeedIcon kind={need.kind} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm leading-snug break-words">{need.question?.text ?? need.title}</span>
              <span className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="shrink-0 font-mono text-[11px]">{need.id}</span>
                <span className="truncate">{detailOf(need)}</span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Under a question, what it is about; under a task or a bug to check, what to do. */
function detailOf({ kind, title, question }: Need) {
  if (question) return title;
  return kind === 'review' ? 'Review it' : 'Check that the fix works';
}

function NeedIcon({ kind }: { kind: Need['kind'] }) {
  if (kind === 'review') return <StatusIcon status="in-review" />;
  if (kind === 'fix') return <BugStatusIcon status="fixed" />;
  return <MessageCircleQuestionMark size={15} className="text-primary" />;
}
