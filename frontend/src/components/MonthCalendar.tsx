import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { firstWeekday, monthGrid, monthOf, monthTitle, shiftMonth, weekdayInitials, type Month } from '@/lib/calendar';
import { iconButtonClass } from '@/lib/formClasses';
import { closePopover } from '@/lib/popover';
import { formatLongDay, fromDay, today } from '@/lib/time';

type DaysProps = {
  selected: string;
  /** Marked with a dot. */
  written: Set<string>;
  /** Where a day leads. */
  pathOf: (day: string) => string;
};

/** A month of days up to today, each a link, with buttons to the months around it. Picking a day closes the popover it is in. */
export function MonthCalendar({ month, onMonth, ...days }: DaysProps & { month: Month; onMonth: (month: Month) => void }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="pl-1 text-sm font-medium">{monthTitle(month)}</h2>
        <div className="flex">
          <button type="button" onClick={() => onMonth(shiftMonth(month, -1))} aria-label="Previous month" className={iconButtonClass}><ChevronLeft size={15} /></button>
          <button type="button" onClick={() => onMonth(shiftMonth(month, 1))} disabled={month >= monthOf(today())} aria-label="Next month" className={iconButtonClass}><ChevronRight size={15} /></button>
        </div>
      </div>
      <MonthGrid key={month} month={month} {...days} />
    </div>
  );
}

function MonthGrid({ month, selected, written, pathOf }: DaysProps & { month: Month }) {
  const weekStart = firstWeekday();
  return (
    <div className="grid animate-fade grid-cols-7 gap-0.5 text-center text-xs">
      {weekdayInitials(weekStart).map((initial, i) => <span key={i} className="pb-1 text-muted-foreground">{initial}</span>)}
      {monthGrid(month, weekStart).map((day, i) =>
        day && day <= today() ? (
          <Link
            key={day}
            to={pathOf(day)}
            onClick={(e) => closePopover(e.currentTarget)}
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
