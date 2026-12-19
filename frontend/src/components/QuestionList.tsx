import { useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, MessageCircleQuestionMark, PenLine, X } from 'lucide-react';
import { FormActions } from '@/components/FormField';
import type { AnswerInput, Question } from '@/lib/api';
import { inputClass } from '@/lib/formClasses';
import { answeredBy, askedBy, chosenOption, nextWaiting, startAt, waitingLabel, waitingQuestions, type OpenedQuestion, type QuestionActions } from '@/lib/questions';

type Props = { owner: { id: string; questions: Question[] }; actions: QuestionActions };

/**
 * What agents asked the developer about a task or a bug, one question at a time in the order asked, from the one a link
 * opened or else the first that waits. A first answer goes on to the next question that waits, and puts the cursor in it.
 */
export function QuestionList({ owner, actions }: Props) {
  const { questions } = owner;
  const opened = (useLocation().state as Partial<OpenedQuestion> | null)?.question ?? null;
  const [step, setStep] = useState(() => startAt(questions, opened));
  const [answered, setAnswered] = useState(false);
  const shown = Math.min(step, questions.length - 1);
  const question = questions[shown];
  if (!question) return null;

  const answer = async (input: AnswerInput) => {
    const saved = await actions.answerQuestion(owner.id, question.id, input);
    if (saved && !question.answer) {
      setStep(nextWaiting(questions, shown));
      setAnswered(true);
    }
    return saved;
  };
  const go = (to: number) => {
    setStep(to);
    setAnswered(false);
  };

  return (
    <div className="space-y-2">
      <QuestionItem key={question.id} question={question} focus={answered} onAnswer={answer} onRemove={() => actions.removeQuestion(owner.id, question.id)} />
      {questions.length > 1 && <Steps step={shown} count={questions.length} onStep={go} />}
    </div>
  );
}

const stepClass = 'flex items-center gap-1 rounded-lg px-2 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40';

/** Back and Next between the questions, and which one is shown. */
function Steps({ step, count, onStep }: { step: number; count: number; onStep: (step: number) => void }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <button type="button" onClick={() => onStep(step - 1)} disabled={step === 0} className={stepClass}>
        <ChevronLeft size={14} /> Back
      </button>
      <span className="text-xs text-muted-foreground tabular-nums">{step + 1} of {count}</span>
      <button type="button" onClick={() => onStep(step + 1)} disabled={step === count - 1} className={stepClass}>
        Next <ChevronRight size={14} />
      </button>
    </div>
  );
}

type ItemProps = { question: Question; onAnswer: (answer: AnswerInput) => Promise<boolean>; onRemove: () => void };

function QuestionItem({ question, focus, onAnswer, onRemove }: ItemProps & { focus: boolean }) {
  const [editing, setEditing] = useState(false);
  if (question.answer && !editing) return <AnsweredQuestion question={question} onEdit={() => setEditing(true)} onRemove={onRemove} />;
  return <AnswerForm question={question} focus={focus || editing} onAnswer={onAnswer} onRemove={onRemove} onClose={editing ? () => setEditing(false) : undefined} />;
}

type FormProps = ItemProps & {
  /** Puts the cursor in the words at once: for an answer being changed, or a question the last answer moved on to. */
  focus: boolean;
  /** Given when it changes an answer there is already: it then has a way back. */
  onClose?: () => void;
};

/** The options to choose from, and the developer's own words beside the choice or instead of it. ⌘Enter answers. */
function AnswerForm({ question, focus, onAnswer, onRemove, onClose }: FormProps) {
  const [choice, setChoice] = useState(question.answer?.choice ?? null);
  const [text, setText] = useState(question.answer?.text ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (choice === null && !text.trim()) return setError('Choose an option, or write your answer.');
    setSaving(true);
    if (await onAnswer({ choice, text })) return onClose?.();
    setSaving(false);
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => (onClose && e.key === 'Escape' ? onClose() : submitOnShortcut(e))}
      aria-label={question.text}
      className="animate-fade space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-3.5"
    >
      <QuestionHeading question={question} tools={!onClose && <DeleteButton id={question.id} onClick={onRemove} />} />
      {question.options.length > 0 && <Options question={question} choice={choice} onChange={setChoice} />}
      <textarea
        autoFocus={focus}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError(null);
        }}
        aria-label="Your words"
        placeholder={question.options.length ? 'Add a line, or answer in your own words' : 'Your answer'}
        className={`${inputClass} field-sizing-content min-h-16 resize-none`}
      />
      <FormActions saving={saving} error={error} submitLabel={onClose ? 'Save' : 'Answer'} onCancel={onClose} />
    </form>
  );
}

/** ⌘Enter answers from anywhere in the form, the text included. */
function submitOnShortcut(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return;
  e.preventDefault();
  e.currentTarget.requestSubmit();
}

/** One option at most, as radio buttons. Pressing the chosen one again chooses none, for an answer in words alone. */
function Options({ question, choice, onChange }: { question: Question; choice: number | null; onChange: (choice: number | null) => void }) {
  return (
    <div role="radiogroup" aria-label="Options" className="space-y-1.5">
      {question.options.map((option, i) => {
        const number = i + 1;
        return (
          <label
            key={number}
            className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-card px-3 py-2 text-sm transition-colors hover:bg-muted has-checked:border-primary/45 has-checked:bg-primary/8 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary/60"
          >
            <input
              type="radio"
              name={question.id}
              checked={choice === number}
              onChange={() => onChange(number)}
              onClick={() => choice === number && onChange(null)}
              className="mt-0.5 accent-primary"
            />
            <span className="min-w-0 flex-1 leading-snug">{option}</span>
            {question.recommended === number && <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">Recommended</span>}
          </label>
        );
      })}
    </div>
  );
}

function AnsweredQuestion({ question, onEdit, onRemove }: { question: Question; onEdit: () => void; onRemove: () => void }) {
  const chosen = chosenOption(question);
  const { answer } = question;
  return (
    <div className="group rounded-xl px-2 py-1.5 transition-colors hover:bg-muted/60">
      <QuestionHeading
        question={question}
        tools={
          <div className="flex gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
            <button type="button" onClick={onEdit} aria-label={`Change the answer to ${question.id}`} title="Change the answer" className="rounded p-0.5 text-muted-foreground hover:text-foreground">
              <PenLine size={13} />
            </button>
            <DeleteButton id={question.id} onClick={onRemove} />
          </div>
        }
      />
      {chosen && (
        <p className="mt-1.5 flex items-start gap-1.5 text-sm font-medium">
          <Check size={14} className="mt-0.5 shrink-0 text-status-done" /> {chosen}
        </p>
      )}
      {answer?.text && <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-muted-foreground">{answer.text}</p>}
      {answer && <p className="mt-1 text-xs text-muted-foreground">{answeredBy(answer)}</p>}
    </div>
  );
}

function QuestionHeading({ question, tools }: { question: Question; tools: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug font-medium break-words">{question.text}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">Asked by {askedBy(question)}</p>
      </div>
      {tools}
    </div>
  );
}

function DeleteButton({ id, onClick }: { id: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Delete ${id}`} title="Delete the question" className="rounded p-0.5 text-muted-foreground hover:text-destructive">
      <X size={13} />
    </button>
  );
}

/** Beside a task or a bug in a list: how many of its questions wait for the developer. Nothing when none does. */
export function WaitingQuestions({ questions }: { questions: Question[] }) {
  const count = waitingQuestions(questions).length;
  if (!count) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary tabular-nums" title={waitingLabel(count)}>
      <MessageCircleQuestionMark size={12} aria-hidden />
      <span aria-hidden>{count}</span>
      <span className="sr-only">{waitingLabel(count)}</span>
    </span>
  );
}
