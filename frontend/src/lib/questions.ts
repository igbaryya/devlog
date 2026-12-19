import type { Answer, AnswerInput, Question } from '@/lib/api';
import { actorLabel } from '@/lib/tasks';
import { formatShortDay, today } from '@/lib/time';

/** What answers or deletes the questions of a task or a bug, `ownerId` being its ID. Each answers whether it worked. */
export type QuestionActions = {
  answerQuestion: (ownerId: string, id: string, answer: AnswerInput | null) => Promise<boolean>;
  removeQuestion: (ownerId: string, id: string) => Promise<boolean>;
};

/** The questions as they will be once the developer's answer is stored: shown at once, then replaced by what the backend kept. */
export const withAnswer = (questions: Question[], id: string, answer: AnswerInput | null): Question[] =>
  questions.map((question) => (question.id === id ? { ...question, answer: answer && { ...answer, by: 'you', date: today() } } : question));

/** Asked, and not answered yet. */
export const waitingQuestions = (questions: Question[]) => questions.filter((question) => !question.answer);

/** What a link hands to the task or bug it opens: the question to show. */
export type OpenedQuestion = { question: string };

/** Where to start: at the question a link opened, or else at the first that waits, or at the first when all are answered. */
export const startAt = (questions: Question[], opened: string | null) => {
  const linked = questions.findIndex((question) => question.id === opened);
  return linked >= 0 ? linked : Math.max(0, questions.findIndex((question) => !question.answer));
};

/** The question that waits after the one at `from`, coming round to the start for one skipped; `from` itself when none waits. */
export const nextWaiting = (questions: Question[], from: number) => {
  const next = [...questions.slice(from + 1), ...questions.slice(0, from)].find((question) => !question.answer);
  return next ? questions.indexOf(next) : from;
};

/** "1 question waits for you", "2 questions wait for you" */
export const waitingLabel = (count: number) => `${count} ${count === 1 ? 'question waits' : 'questions wait'} for you`;

/** The option the answer chose, if it chose one. */
export const chosenOption = ({ options, answer }: Question) => (answer?.choice ? options[answer.choice - 1] ?? null : null);

/** "Claude Code, Dec 19" */
export const askedBy = ({ by, date }: Question) => [actorLabel(by), date && formatShortDay(date)].filter(Boolean).join(', ');

/** "You, Dec 19", or "You, via Claude Code, Dec 19" for what an agent passed on from a session. */
export const answeredBy = ({ by, date }: Answer) => ['You', by !== 'you' && `via ${actorLabel(by)}`, date && formatShortDay(date)].filter(Boolean).join(', ');
