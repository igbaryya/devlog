import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react';
import type { JournalSummary } from '@/lib/api';
import { firstWeekday, monthGrid, monthOf, monthTitle, shiftMonth, weekdayInitials } from '@/lib/calendar';
import { iconButtonClass } from '@/lib/formClasses';
import { dayName, formatLongDay, fromDay, today } from '@/lib/time';

type Props = { slug: string; entries: JournalSummary[]; selected: string };

/** The journal's index: a month to jump around in, and what was written in it. Follows `selected` to its month. */
export function JournalIndex({ slug, entries, selected }: Props) {
  const [month, setMonth] = useState(monthOf(selected));
  const inMonth = entries.filter((entry) => monthOf(entry.date) === month);

  return (
    <nav aria-label="Journal days" className="space-y-5">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="pl-1 text-sm font-medium">{monthTitle(month)}</h2>
          <div className="flex">
            <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month" className={iconButtonClass}><ChevronLeft size={15} /></button>
            <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= monthOf(today())} aria-label="Next month" className={iconButtonClass}><ChevronRight size={15} /></button>
          </div>
        </div>
        <MonthCalendar key={month} slug={slug} month={month} selected={selected} written={new Set(inMonth.map((entry) => entry.date))} />
      </div>
      <EntryList slug={slug} entries={inMonth} selected={selected} />
    </nav>
  );
}

function MonthCalendar({ slug, month, selected, written }: { slug: string; month: string; selected: string; written: Set<string> }) {
  const weekStart = firstWeekday();
  return (
    <div className="grid animate-fade grid-cols-7 gap-0.5 text-center text-xs">
      {weekdayInitials(weekStart).map((initial, i) => <span key={i} className="pb-1 text-muted-foreground">{initial}</span>)}
      {monthGrid(month, weekStart).map((day, i) =>
        day && day <= today() ? (
          <Link
            key={day}
            to={`/${slug}/journal/${day}`}
            aria-label={`${formatLongDay(day)}${written.has(day) ? '' : ', nothing written'}`}
            aria-current={day === selected ? 'date' : undefined}
            className={`relative flex aspect-square items-center justify-center rounded-lg tabular-nums transition-colors ${
              day === selected ? 'bg-primary font-medium text-primary-foreground' : written.has(day) ? 'font-medium hover:bg-muted' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            {fromDay(day).getDate()}
            {written.has(day) && <span className={`absolute bottom-1 size-1 rounded-full ${day === selected ? 'bg-primary-foreground' : 'bg-primary'}`} />}
          </Link>
        ) : (
          <span key={day ?? `blank-${i}`} className="flex aspect-square items-center justify-center text-muted-foreground/40 tabular-nums">{day && fromDay(day).getDate()}</span>
        )
      )}
    </div>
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
