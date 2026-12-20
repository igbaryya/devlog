import { Link } from 'react-router-dom';
import { BookOpen, Plus, X } from 'lucide-react';
import { Menu, MenuItem } from '@/components/Menu';
import { useApi } from '@/hooks/useApi';
import { useProject } from '@/hooks/useProject';
import { api, type JournalSummary, type Milestone } from '@/lib/api';
import { iconButtonClass, menuTriggerClass } from '@/lib/formClasses';
import { suggestedDays } from '@/lib/milestones';
import { dayName, formatLongDay, formatShortDay } from '@/lib/time';

/**
 * The days of the journal that tell how the milestone went, oldest first, to read on. Days written while its releases were under
 * way are offered to attach; any other day with an entry is in a menu.
 */
export function MilestoneJournal({ milestone, onChange }: { milestone: Milestone; onChange: (journal: string[]) => void }) {
  const { project, version } = useProject();
  const { data: entries } = useApi(() => api.journal.list(project.slug), `journal:${version}`);
  const written = entries?.map((entry) => entry.date) ?? [];
  const suggested = suggestedDays(milestone, written);
  const others = written.filter((day) => !milestone.journal.includes(day) && !suggested.includes(day)).sort().reverse();
  const attach = (day: string) => onChange([...milestone.journal, day].sort());
  const detach = (day: string) => onChange(milestone.journal.filter((attached) => attached !== day));

  return (
    <div>
      {!milestone.journal.length && !suggested.length && <p className="text-sm text-muted-foreground">Attach the days of the journal that tell how it went.</p>}
      <ol className="-mx-2">
        {milestone.journal.map((day) => <AttachedDay key={day} slug={project.slug} day={day} entry={entries?.find((entry) => entry.date === day)} onDetach={() => detach(day)} />)}
      </ol>
      {suggested.length > 0 && <Suggestions days={suggested} onAttach={attach} />}
      {others.length > 0 && <AttachMenu days={others} onAttach={attach} />}
    </div>
  );
}

function AttachedDay({ slug, day, entry, onDetach }: { slug: string; day: string; entry: JournalSummary | undefined; onDetach: () => void }) {
  return (
    <li className="group flex items-start gap-1">
      <Link to={`/${slug}/journal/${day}`} className="min-w-0 flex-1 rounded-lg px-2 py-2 transition-colors hover:bg-muted">
        <span className="flex items-baseline gap-2 text-sm">
          <span className="font-medium">{formatLongDay(day)}</span>
          <span className="text-xs text-muted-foreground">{dayName(day)}</span>
        </span>
        {entry?.quote && <span className="mt-1 block font-serif text-[0.9375rem] leading-snug text-primary italic">“{entry.quote}”</span>}
      </Link>
      <button type="button" onClick={onDetach} aria-label={`Take ${formatLongDay(day)} off`} title="Take this day off the milestone" className={`${iconButtonClass} mt-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100`}>
        <X size={14} />
      </button>
    </li>
  );
}

/** Days written while it was under way, each one press from being attached. */
function Suggestions({ days, onAttach }: { days: string[]; onAttach: (day: string) => void }) {
  return (
    <div className="mt-3 rounded-xl border border-dashed border-border px-3 py-2.5">
      <p className="text-xs text-muted-foreground">Written while it was under way</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {days.map((day) => (
          <button key={day} type="button" onClick={() => onAttach(day)} aria-label={`Attach ${formatLongDay(day)}`} title={`Attach ${formatLongDay(day)}`} className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs tabular-nums transition-colors hover:bg-primary/12 hover:text-primary">
            <Plus size={12} /> {formatShortDay(day)}
          </button>
        ))}
      </div>
    </div>
  );
}

function AttachMenu({ days, onAttach }: { days: string[]; onAttach: (day: string) => void }) {
  const trigger = <button className={`${menuTriggerClass} -mx-2 mt-2 text-muted-foreground hover:text-foreground`}><BookOpen size={14} /> Attach another day</button>;
  return (
    <Menu label="Attach a day of the journal" trigger={trigger}>
      {days.map((day) => (
        <MenuItem key={day} onSelect={() => onAttach(day)}>
          {formatLongDay(day)} <span className="ml-1 text-xs text-muted-foreground">{dayName(day)}</span>
        </MenuItem>
      ))}
    </Menu>
  );
}
