import { useApi } from '@/hooks/useApi';
import { useListChanges } from '@/hooks/useListChanges';
import { api, type Bug, type BugInput, type BugPatch } from '@/lib/api';
import type { ChangeActions } from '@/lib/changelog';
import { withAnswer, type QuestionActions } from '@/lib/questions';

export type BugActions = ChangeActions & QuestionActions & {
  create: (input: BugInput) => Promise<boolean>;
  update: (id: string, patch: BugPatch) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
};

/** A project's bugs and everything that changes them, each change shown at once (useListChanges). Actions answer whether they worked. */
export function useBugs(slug: string, version: number) {
  const { data, error, loading, refetch } = useApi(() => api.bugs.list(slug), `bugs:${version}`);
  const { items: bugs, run } = useListChanges(data, refetch);
  const withBug = (id: string, change: (bug: Bug) => Bug) => bugs.map((bug) => (bug.id === id ? change(bug) : bug));

  const actions: BugActions = {
    create: (input) => run(() => api.bugs.create(slug, input)),
    update: (id, patch) => run(() => api.bugs.update(slug, id, patch), withBug(id, (bug) => ({ ...bug, ...patch }))),
    remove: (id) => run(() => api.bugs.remove(slug, id), bugs.filter((bug) => bug.id !== id)),
    addChange: (bugId, input) => run(() => api.bugChangelog.create(slug, bugId, input)),
    updateChange: (bugId, id, input) => run(() => api.bugChangelog.update(slug, bugId, id, input)),
    removeChange: (bugId, id) =>
      run(
        () => api.bugChangelog.remove(slug, bugId, id),
        withBug(bugId, (bug) => ({ ...bug, changelog: bug.changelog.filter((c) => c.id !== id) }))
      ),
    answerQuestion: (bugId, id, answer) =>
      run(
        () => api.bugQuestions.answer(slug, bugId, id, answer),
        withBug(bugId, (bug) => ({ ...bug, questions: withAnswer(bug.questions, id, answer) }))
      ),
    removeQuestion: (bugId, id) =>
      run(
        () => api.bugQuestions.remove(slug, bugId, id),
        withBug(bugId, (bug) => ({ ...bug, questions: bug.questions.filter((q) => q.id !== id) }))
      ),
  };

  return { bugs, actions, error, loading: loading && !data };
}
