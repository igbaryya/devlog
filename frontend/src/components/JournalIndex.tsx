import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag } from 'lucide-react';
import { MonthCalendar } from '@/components/MonthCalendar';
import type { JournalSummary } from '@/lib/api';
import { monthOf } from '@/lib/calendar';
import { dayName, formatLongDay } from '@/lib/time';

type Props = { slug: string; entries: JournalSummary[]; selected: string };

/** The journal's index: a month to jump around in, and what was written in it. Follows `selected` to its month. */
export function JournalIndex({ slug, entries, selected }: Props) {
  const [month, setMonth] = useState(monthOf(selected));
  const inMonth = entries.filter((entry) => monthOf(entry.date) === month);

  return (
    <nav aria-label="Journal days" className="space-y-5">
      <MonthCalendar
        month={month}
        onMonth={setMonth}
        selected={selected}
        written={new Set(inMonth.map((entry) => entry.date))}
        pathOf={(day) => `/${slug}/journal/${day}`}
      />
      <EntryList slug={slug} entries={inMonth} selected={selected} />
    </nav>
  );
}

function EntryList({ slug, entries, selected }: { slug: string; entries: JournalSummary[]; selected: string }) {
  if (!entries.length) return <p className="px-1 text-sm text-muted-foreground">Nothing written this month.</p>;
  return (
    <ul className="space-y-0.5 border-t border-border pt-3">
      {entries.map((entry) => (
        <li key={entry.date}>
          <Link
            to={`/${slug}/journal/${entry.date}`}
            className={`block rounded-lg px-3 py-2.5 transition-colors ${entry.date === selected ? 'bg-primary/8' : 'hover:bg-muted'}`}
          >
            <span className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">{formatLongDay(entry.date)}</span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {entry.summaryWanted && <Flag size={11} aria-label="Flagged for summary" className="text-primary" />}
                {dayName(entry.date)}
              </span>
            </span>
            {entry.excerpt && <span className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{entry.excerpt}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
