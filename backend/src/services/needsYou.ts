import type { Store } from '../storage/store';
import { listBugs } from './bugs';
import type { Question } from './recordsText';
import { listTasks } from './tasks';

/** Something only the developer can do: answer what an agent asked, review a task, or check that a fix works. */
export interface Need {
  kind: 'question' | 'review' | 'fix';
  /** Whether it is on a task or a bug, with its ID and title. */
  on: 'task' | 'bug';
  id: string;
  title: string;
  /** The question, for one. */
  question: Pick<Question, 'id' | 'text'> | null;
}

/** The questions that wait for an answer, then the tasks in review and the fixes to check: tasks in board order and bugs as reported, each question in the order asked. */
export async function getNeedsYou(store: Store, slug: string): Promise<Need[]> {
  const [tasks, bugs] = await Promise.all([listTasks(store, slug), listBugs(store, slug)]);
  return [
    ...tasks.flatMap(waitingOn('task')),
    ...bugs.flatMap(waitingOn('bug')),
    ...tasks.filter((task) => task.status === 'in-review').map(toCheck('review', 'task')),
    ...bugs.filter((bug) => bug.status === 'fixed').map(toCheck('fix', 'bug')),
  ];
}

type Asking = { id: string; title: string; questions: Question[] };

const waitingOn = (on: Need['on']) => ({ id, title, questions }: Asking): Need[] =>
  questions.filter((question) => !question.answer).map((question) => ({ kind: 'question', on, id, title, question: { id: question.id, text: question.text } }));

const toCheck = (kind: Need['kind'], on: Need['on']) => ({ id, title }: Asking): Need => ({ kind, on, id, title, question: null });
