import { useApi } from '@/hooks/useApi';
import { useListChanges } from '@/hooks/useListChanges';
import { api, type ChangelogInput, type SubtaskPatch, type Task, type TaskInput, type TaskPatch } from '@/lib/api';
import { withAnswer, type QuestionActions } from '@/lib/questions';
import { groupNames, moveTask } from '@/lib/tasks';

export type TaskActions = QuestionActions & {
  create: (input: TaskInput) => Promise<boolean>;
  update: (id: string, patch: TaskPatch) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
  renameGroup: (group: string, name: string) => Promise<boolean>;
  addSubtask: (taskId: string, title: string) => Promise<boolean>;
  updateSubtask: (taskId: string, id: string, patch: SubtaskPatch) => Promise<boolean>;
  removeSubtask: (taskId: string, id: string) => Promise<boolean>;
  addChange: (taskId: string, input: ChangelogInput) => Promise<boolean>;
  updateChange: (taskId: string, id: string, input: ChangelogInput) => Promise<boolean>;
  removeChange: (taskId: string, id: string) => Promise<boolean>;
};

/** A project's tasks and everything that changes them, each change shown at once (useListChanges). Actions answer whether they worked. */
export function useTasks(slug: string, version: number) {
  const { data, error, loading, refetch } = useApi(() => api.tasks.list(slug), `tasks:${version}`);
  const { items: tasks, run } = useListChanges(data, refetch);

  const withTask = (id: string, change: (task: Task) => Task) => tasks.map((task) => (task.id === id ? change(task) : task));

  const actions: TaskActions = {
    create: (input) => run(() => api.tasks.create(slug, input)),
    update: (id, patch) => run(() => api.tasks.update(slug, id, patch), expectUpdate(tasks, id, patch)),
    remove: (id) => run(() => api.tasks.remove(slug, id), tasks.filter((task) => task.id !== id)),
    renameGroup: (group, name) =>
      run(
        () => api.tasks.renameGroup(slug, group, name),
        tasks.map((task) => (task.group === group ? { ...task, group: name } : task))
      ),
    addSubtask: (taskId, title) => run(() => api.subtasks.create(slug, taskId, title)),
    updateSubtask: (taskId, id, patch) =>
      run(
        () => api.subtasks.update(slug, taskId, id, patch),
        withTask(taskId, (task) => ({ ...task, subtasks: task.subtasks.map((s) => (s.id === id ? { ...s, ...patch } : s)) }))
      ),
    removeSubtask: (taskId, id) =>
      run(
        () => api.subtasks.remove(slug, taskId, id),
        withTask(taskId, (task) => ({ ...task, subtasks: task.subtasks.filter((s) => s.id !== id) }))
      ),
    addChange: (taskId, input) => run(() => api.changelog.create(slug, taskId, input)),
    updateChange: (taskId, id, input) => run(() => api.changelog.update(slug, taskId, id, input)),
    removeChange: (taskId, id) =>
      run(
        () => api.changelog.remove(slug, taskId, id),
        withTask(taskId, (task) => ({ ...task, changelog: task.changelog.filter((c) => c.id !== id) }))
      ),
    answerQuestion: (taskId, id, answer) =>
      run(
        () => api.questions.answer(slug, taskId, id, answer),
        withTask(taskId, (task) => ({ ...task, questions: withAnswer(task.questions, id, answer) }))
      ),
    removeQuestion: (taskId, id) =>
      run(
        () => api.questions.remove(slug, taskId, id),
        withTask(taskId, (task) => ({ ...task, questions: task.questions.filter((q) => q.id !== id) }))
      ),
  };

  return { tasks, groups: groupNames(tasks), actions, error, loading: loading && !data };
}

function expectUpdate(tasks: Task[], id: string, { beforeId, ...fields }: TaskPatch): Task[] {
  const changed = tasks.map((task) => (task.id === id ? { ...task, ...fields } : task));
  return fields.status ? moveTask(changed, id, fields.status, beforeId) : changed;
}
