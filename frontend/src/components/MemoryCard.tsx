import { useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { Markdown } from '@/components/Markdown';
import type { Memory } from '@/lib/api';
import { iconButtonClass } from '@/lib/formClasses';
import { dayName, formatLongDay } from '@/lib/time';

const hiddenKey = (slug: string) => `devlog-hidden-memory-${slug}`;

function readHidden(slug: string): string | null {
  try { return localStorage.getItem(hiddenKey(slug)); } catch { return null; }
}

/** A look back at earlier days. Hiding it hides this one; the next memory shows again. */
export function MemoryCard({ slug, memory }: { slug: string; memory: Memory }) {
  const name = `${memory.title} ${memory.days[0].date}`;
  const [hidden, setHidden] = useState(() => readHidden(slug));
  if (hidden === name) return null;

  const hide = () => {
    setHidden(name);
    try { localStorage.setItem(hiddenKey(slug), name); } catch { /* still hidden for this visit */ }
  };

  return (
    <section aria-label={memory.title} className="relative pane px-7 py-6 md:px-10">
      <h2 className="pr-8 text-sm font-medium">{memory.title}</h2>
      <button type="button" onClick={hide} aria-label="Hide this memory" title="Hide this memory" className={`${iconButtonClass} absolute top-4 right-4`}>
        <X size={14} />
      </button>
      <ol className="mt-3 space-y-2.5">
        {memory.days.map(({ date, text }) => (
          <li key={date} className="gap-5 sm:grid sm:grid-cols-[7rem_minmax(0,1fr)]">
            <Link to={`/${slug}/journal/${date}`} className="text-sm leading-6 text-muted-foreground transition-colors hover:text-primary">
              {memory.days.length > 1 ? dayName(date) : formatLongDay(date)}
            </Link>
            <Markdown variant="quote">{text}</Markdown>
          </li>
        ))}
      </ol>
    </section>
  );
}
