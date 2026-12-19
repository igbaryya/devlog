import { Link } from 'react-router-dom';
import { MessageCircleQuestionMark } from 'lucide-react';
import { BugStatusIcon } from '@/components/BugIcons';
import { StatusIcon } from '@/components/TaskIcons';
import type { Need } from '@/lib/api';
import type { OpenedQuestion } from '@/lib/questions';

/** What waits for the developer, each opening its task or bug, at the question for a question. */
export function NeedsYou({ slug, needs }: { slug: string; needs: Need[] }) {
  if (!needs.length) return <p className="text-sm text-muted-foreground">Nothing needs you right now.</p>;
  return (
    <ul className="-mx-2">
      {needs.map((need) => (
        <li key={need.question?.id ?? `${need.kind}:${need.id}`}>
          <Link
            to={`/${slug}/${need.on}s?${need.on}=${need.id}`}
            state={need.question && ({ question: need.question.id } satisfies OpenedQuestion)}
            className="flex gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-muted"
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
