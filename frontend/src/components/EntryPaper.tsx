import { Marbling } from '@/components/Backdrop';
import { Markdown } from '@/components/Markdown';
import type { JournalEntry } from '@/lib/api';
import { statusSections } from '@/lib/journal';
import { formatDatedDay } from '@/lib/time';

/** A day as it is printed: a marbled title, then each section with its heading beside it. Only on paper. */
export function EntryPaper({ projectName, entry, full }: { projectName: string; entry: JournalEntry; full: boolean }) {
  return (
    <div className="hidden print:block">
      <header className="relative overflow-hidden rounded-[0.35cm] border border-border px-[0.9cm] pt-[0.7cm] pb-[0.8cm]">
        <Marbling className="absolute inset-0 size-full" />
        <div className="relative">
          <p className="text-[10pt] text-primary"><strong className="font-semibold">{projectName}</strong> | Daily status</p>
          <h2 className="mt-[0.9cm] font-serif text-[23pt] leading-none font-semibold tracking-tight">{formatDatedDay(entry.date)}</h2>
        </div>
      </header>
      {entry.quote && <p className="mt-[0.7cm] text-center font-serif text-[12.5pt] leading-snug text-balance text-primary italic">“{entry.quote}”</p>}
      {statusSections(entry, full).map(({ heading, body }, i) => (
        <section key={i} className="mt-[0.7cm] grid grid-cols-[3.3cm_minmax(0,1fr)] gap-x-[0.6cm] border-t border-border pt-[0.45cm]">
          <h3 className="font-serif text-[11.5pt] leading-snug font-semibold text-primary">{heading}</h3>
          <Markdown variant="paper">{body}</Markdown>
        </section>
      ))}
    </div>
  );
}
