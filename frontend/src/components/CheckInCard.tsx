import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowRight, ListPlus, PenLine, X } from 'lucide-react';
import { FormActions } from '@/components/FormField';
import { GhostScroll } from '@/components/GhostScroll';
import { Markdown } from '@/components/Markdown';
import { SatisfactionFace, SatisfactionPicker } from '@/components/Satisfaction';
import { TaskLinks } from '@/components/TaskLinks';
import { useHidden } from '@/hooks/useHidden';
import { useSubmit } from '@/hooks/useSubmit';
import { api, type CheckIn, type Task } from '@/lib/api';
import { askedNow, lookedBack, pastDayTitle, satisfactionOf, type Question } from '@/lib/checkIn';
import { iconButtonClass, writingClass } from '@/lib/formClasses';
import { today } from '@/lib/time';

type Props = {
  slug: string;
  /** 0 to 23 */
  hour: number;
  checkIn: CheckIn | null;
  doneToday: Task[];
  /** The next steps the journal ends with, to start a plan from. */
  nextSteps: string | null;
  onSaved: (checkIn: CheckIn) => void;
};

/**
 * The developer's own word on today. In the morning it asks for the plan and in the evening how the day went; once
 * answered, it shows the answer.
 */
export function CheckInCard({ slug, hour, checkIn, doneToday, nextSteps, onSaved }: Props) {
  // A question someone is answering stays, even when the hour moves on to the next one.
  const [open, setOpen] = useState<{ question: Question; editing: boolean } | null>(null);
  const asked = askedNow(hour, checkIn);
  const [hidden, hide] = useHidden(`devlog-hidden-check-in-${slug}`, `${asked} ${today()}`);
  const shown = open ?? (asked && !hidden ? { question: asked, editing: false } : null);

  if (shown) {
    const form: FormProps = {
      slug,
      checkIn,
      editing: shown.editing,
      onStart: () => setOpen(shown),
      onClose: () => setOpen(null),
      onHide: () => {
        setOpen(null);
        // Past the hour for this question, closing it is enough: the one asked now is another.
        if (shown.question === asked) hide();
      },
      onSaved: (saved) => {
        setOpen(null);
        onSaved(saved);
      },
    };
    return shown.question === 'plan' ? <PlanForm {...form} nextSteps={nextSteps} /> : <ReflectionForm {...form} doneToday={doneToday} />;
  }
  if (checkIn && lookedBack(checkIn)) return <DayLookedBack checkIn={checkIn} onEdit={() => setOpen({ question: 'reflection', editing: true })} />;
  if (checkIn?.plan) {
    return <TodaysPlan plan={checkIn.plan} onEdit={() => setOpen({ question: 'plan', editing: true })} onLookBack={() => setOpen({ question: 'reflection', editing: true })} />;
  }
  return null;
}

type FormProps = {
  slug: string;
  checkIn: CheckIn | null;
  /** Opened by the developer, to change an answer or give it early, rather than asked. */
  editing: boolean;
  onStart: () => void;
  onClose: () => void;
  onHide: () => void;
  onSaved: (checkIn: CheckIn) => void;
};

function PlanForm({ nextSteps, ...form }: FormProps & { nextSteps: string | null }) {
  const [date] = useState(today);
  const [plan, setPlan] = useState(form.checkIn?.plan ?? '');
  const { saving, error, submit } = useSubmit(() => api.checkIns.save(form.slug, date, { plan }), form.onSaved);

  return (
    <CheckInForm {...form} title="What’s the plan for today?" submitLabel="Set the plan" saving={saving} error={error} onSubmit={submit}>
      <div>
        <textarea
          autoFocus={form.editing}
          required={!form.editing}
          value={plan}
          onChange={(e) => setPlan(e.target.value)}
          aria-label="The plan for today, in Markdown"
          placeholder="The one thing that would make today a good day, and whatever else fits"
          className={`${writingClass} min-h-28 rounded-xl px-4 py-3`}
        />
        {nextSteps && !plan && (
          <button type="button" onClick={() => setPlan(nextSteps)} className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <ListPlus size={15} /> Start from the latest entry’s next steps
          </button>
        )}
      </div>
    </CheckInForm>
  );
}

function ReflectionForm({ doneToday, ...form }: FormProps & { doneToday: Task[] }) {
  // Taken when the question opens: an answer finished after midnight is still about the day that was asked about.
  const [date] = useState(today);
  const [satisfaction, setSatisfaction] = useState(form.checkIn?.satisfaction ?? null);
  const [reflection, setReflection] = useState(form.checkIn?.reflection ?? '');
  const { saving, error, submit } = useSubmit(() => api.checkIns.save(form.slug, date, { reflection, satisfaction }), form.onSaved);

  return (
    <CheckInForm {...form} title="How was your dev day?" submitLabel="Close the day" saving={saving} error={error} onSubmit={submit}>
      <PlanBesideDone slug={form.slug} plan={form.checkIn?.plan ?? null} doneLabel="Done today" done={doneToday} />
      <SatisfactionPicker value={satisfaction} onChange={setSatisfaction} />
      <textarea
        autoFocus={form.editing}
        value={reflection}
        onChange={(e) => setReflection(e.target.value)}
        aria-label="How the day went, in Markdown"
        placeholder="What went well, what got in the way, and what you’d tell yourself tomorrow morning"
        className={`${writingClass} min-h-28 rounded-xl px-4 py-3`}
      />
    </CheckInForm>
  );
}

type CheckInFormProps = Pick<FormProps, 'editing' | 'onStart' | 'onClose' | 'onHide'> & {
  title: string;
  submitLabel: string;
  saving: boolean;
  error: string | null;
  onSubmit: (e: FormEvent) => void;
  children: ReactNode;
};

/** A question with its answer being written. ⌘Enter answers; a question that was asked can be put off until the next day. */
function CheckInForm({ title, submitLabel, editing, saving, error, onSubmit, onStart, onClose, onHide, children }: CheckInFormProps) {
  const submitOnShortcut = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    e.currentTarget.requestSubmit();
  };

  return (
    <CheckInPane title={title} corner={!editing && <CornerButton label="Not today" icon={<X size={14} />} onClick={onHide} />}>
      <form onSubmit={onSubmit} onKeyDown={submitOnShortcut} onChange={onStart} className="space-y-6">
        {children}
        <FormActions saving={saving} error={error} submitLabel={submitLabel} onCancel={editing ? onClose : undefined} />
      </form>
    </CheckInPane>
  );
}

function TodaysPlan({ plan, onEdit, onLookBack }: { plan: string; onEdit: () => void; onLookBack: () => void }) {
  return (
    <CheckInPane title="Today’s plan" corner={<CornerButton label="Change the plan" icon={<PenLine size={14} />} onClick={onEdit} />}>
      <GhostScroll height="max-h-96"><Markdown variant="page">{plan}</Markdown></GhostScroll>
      <button type="button" onClick={onLookBack} className="group mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
        Done for today? Look back on it <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
      </button>
    </CheckInPane>
  );
}

function DayLookedBack({ checkIn, onEdit }: { checkIn: CheckIn; onEdit: () => void }) {
  const { plan, reflection, satisfaction } = checkIn;
  return (
    <CheckInPane
      title={satisfactionOf(satisfaction)?.day ?? 'How today went'}
      face={satisfaction}
      corner={<CornerButton label="Change how it went" icon={<PenLine size={14} />} onClick={onEdit} />}
    >
      {reflection && <GhostScroll height="max-h-96"><Markdown variant="page">{reflection}</Markdown></GhostScroll>}
      {plan && (
        <div className={reflection ? 'mt-6 border-t border-border pt-5' : ''}>
          <h3 className="mb-2 text-sm font-medium">The plan was</h3>
          <GhostScroll height="max-h-60"><Markdown variant="quote">{plan}</Markdown></GhostScroll>
        </div>
      )}
    </CheckInPane>
  );
}

/** A day gone by, in the developer's own words: how it went, beside its plan and what got done. It can't be changed from here. */
export function PastCheckIn({ slug, checkIn, done }: { slug: string; checkIn: CheckIn | null; done: Task[] }) {
  const reflection = checkIn?.reflection;
  return (
    <CheckInPane title={pastDayTitle(checkIn)} face={checkIn?.satisfaction}>
      <div className="space-y-6">
        {reflection && <GhostScroll height="max-h-96"><Markdown variant="page">{reflection}</Markdown></GhostScroll>}
        <PlanBesideDone slug={slug} plan={checkIn?.plan ?? null} doneLabel="Done that day" done={done} />
      </div>
    </CheckInPane>
  );
}

function PlanBesideDone({ slug, plan, doneLabel, done }: { slug: string; plan: string | null; doneLabel: string; done: Task[] }) {
  return (
    <div className={`grid gap-3 ${plan ? 'md:grid-cols-2' : ''}`}>
      {plan && <Inset title="The plan was"><Markdown variant="quote">{plan}</Markdown></Inset>}
      <Inset title={done.length ? `${doneLabel}: ${done.length}` : doneLabel}>
        <TaskLinks slug={slug} tasks={done} empty="No task was marked done. Some days go into the hard parts." />
      </Inset>
    </div>
  );
}

function CheckInPane({ title, face = null, corner, children }: { title: string; face?: number | null; corner?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="relative pane sky-wash animate-fade px-7 py-8 md:px-10">
      <div className="flex items-center gap-3.5 pr-10">
        {face && <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><SatisfactionFace value={face} size={26} /></span>}
        <h2 className="font-serif text-3xl leading-tight font-semibold tracking-tight text-balance">{title}</h2>
      </div>
      {corner && <div className="absolute top-5 right-5">{corner}</div>}
      <div className="mt-6 empty:hidden">{children}</div>
    </section>
  );
}

function CornerButton({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-label={label} title={label} className={iconButtonClass}>{icon}</button>;
}

function Inset({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl bg-muted px-4 py-3.5">
      <h3 className="mb-2 text-sm font-medium">{title}</h3>
      <GhostScroll height="max-h-60">{children}</GhostScroll>
    </section>
  );
}
