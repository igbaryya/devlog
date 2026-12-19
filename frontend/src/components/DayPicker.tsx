import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Toolbar } from 'glisse';
import { MonthCalendar } from '@/components/MonthCalendar';
import { Popover } from '@/components/Popover';
import { useApi } from '@/hooks/useApi';
import { useProject } from '@/hooks/useProject';
import { api } from '@/lib/api';
import { monthOf } from '@/lib/calendar';
import { dayName, formatLongDay, shiftDay, today } from '@/lib/time';

type Props = {
  /** The day the overview shows. */
  day: string;
  /** Where a day leads. */
  pathOf: (day: string) => string;
};

/** Which day the overview shows: a day back or on, any day from the calendar, and back to today. */
export function DayPicker({ day, pathOf }: Props) {
  const navigate = useNavigate();
  const step = (label: string, icon: ReactNode, to: string) => ({
    label: `${label}: ${formatLongDay(to)}`,
    icon,
    disabled: to > today(),
    onSelect: () => navigate(pathOf(to)),
  });

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm">
        <span className="font-medium">{dayName(day)}</span> <span className="text-muted-foreground">{formatLongDay(day)}</span>
      </p>
      <div className="flex items-center gap-2">
        {day !== today() && <Button size="md" onClick={() => navigate(pathOf(today()))}>Today</Button>}
        <Toolbar aria-label="Days" items={[[step('Day before', <ChevronLeft />, shiftDay(day, -1)), step('Day after', <ChevronRight />, shiftDay(day, 1))]]} />
        <DayCalendar day={day} pathOf={pathOf} />
      </div>
    </div>
  );
}

/** Any day, from a calendar that marks the days with something written. Read each time it opens. */
function DayCalendar({ day, pathOf }: Props) {
  const [openings, setOpenings] = useState(0);
  return (
    <Popover label="Pick a day" role="dialog" onOpen={() => setOpenings((n) => n + 1)} trigger={<Button size="md" icon={<CalendarDays />} />}>
      <div className="w-64 p-1.5">{openings > 0 && <WrittenDays key={openings} opening={openings} day={day} pathOf={pathOf} />}</div>
    </Popover>
  );
}

/** Opens on the month of the day shown. */
function WrittenDays({ opening, day, pathOf }: Props & { opening: number }) {
  const { project, version } = useProject();
  const { data } = useApi(() => api.projects.days(project.slug), `days:${version}:${opening}`);
  const [month, setMonth] = useState(monthOf(day));
  return <MonthCalendar month={month} onMonth={setMonth} selected={day} written={new Set(data)} pathOf={pathOf} />;
}
