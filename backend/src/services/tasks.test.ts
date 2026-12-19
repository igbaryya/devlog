import { beforeEach, describe, expect, it } from 'vitest';
import { answerSchema, askQuestionSchema, createChangelogEntrySchema, updateQuestionSchema } from '../schemas/records';
import { createTaskSchema } from '../schemas/tasks';
import type { Store } from '../storage/store';
import { storeWithProject } from '../test/helpers';
import { agentActor, uiActor } from '../utils/actor';
import { localDate } from '../utils/dates';
import {
  askQuestion,
  createChangelogEntry,
  createSubtask,
  createTask,
  deleteChangelogEntry,
  deleteQuestion,
  deleteSubtask,
  deleteTask,
  getTask,
  listTasks,
  renameGroup,
  updateChangelogEntry,
  updateQuestion,
  updateSubtask,
  updateTask,
} from './tasks';

const agent = agentActor('claude-code');

describe('tasks', () => {
  let store: Store;

  const create = (title: string, fields = {}) => createTask(store, 'devlog', createTaskSchema.parse({ title, ...fields }), uiActor);
  const ids = async () => (await listTasks(store, 'devlog')).map((t) => t.id);

  beforeEach(async () => {
    store = await storeWithProject();
  });

  it('numbers tasks in order, also when they are created at the same time', async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => create(`Task ${i}`)));
    expect(await ids()).toEqual(Array.from({ length: 20 }, (_, i) => `DEV-${String(i + 1).padStart(3, '0')}`));
  });

  it('never reuses the ID of a deleted task or subtask', async () => {
    await create('First');
    const second = await create('Second', { subtasks: ['a', 'b'] });
    expect(second.subtasks.map((s) => s.id)).toEqual(['DEV-002_s1', 'DEV-002_s2']);

    await deleteSubtask(store, 'devlog', 'DEV-002', 'DEV-002_s2', uiActor);
    const withThird = await createSubtask(store, 'devlog', 'DEV-002', 'c', uiActor);
    expect(withThird.subtasks.map((s) => s.id)).toEqual(['DEV-002_s1', 'DEV-002_s3']);

    await deleteTask(store, 'devlog', 'DEV-002', uiActor);
    expect((await create('Third')).id).toBe('DEV-003');
  });

  it('does not lose an update when two change the same task at once', async () => {
    await create('Shared');
    await Promise.all([
      updateTask(store, 'devlog', 'DEV-001', { status: 'in-progress' }, agent),
      updateTask(store, 'devlog', 'DEV-001', { priority: 'urgent' }, uiActor),
      createSubtask(store, 'devlog', 'DEV-001', 'step', agent),
    ]);
    expect(await getTask(store, 'devlog', 'DEV-001')).toMatchObject({ status: 'in-progress', priority: 'urgent', subtasks: [{ title: 'step' }] });
  });

  it('refuses a second task with the same title', async () => {
    await create('Fix the search');
    await expect(create('fix the  Search!')).rejects.toThrow('DEV-001 (Todo) has the same title');
    expect((await create('Fix the search', { allowDuplicate: true })).id).toBe('DEV-002');
  });

  it('makes an agent say what confirmed that a task is done', async () => {
    await create('Ship it');
    await expect(updateTask(store, 'devlog', 'DEV-001', { status: 'done' }, agent)).rejects.toThrow('what confirmed');
    const done = await updateTask(store, 'devlog', 'DEV-001', { status: 'done', note: 'All tests pass' }, agent);
    expect(done.completed).not.toBeNull();
    expect((await getTask(store, 'devlog', 'DEV-001')).history[0]).toMatchObject({ actor: 'claude-code', text: 'Moved from Todo to Done: All tests pass' });
  });

  it('clears the completion time when a task is reopened', async () => {
    await create('Ship it', { status: 'done' });
    expect((await updateTask(store, 'devlog', 'DEV-001', { status: 'todo' }, uiActor)).completed).toBeNull();
  });

  it('does not overwrite a description that changed since it was read', async () => {
    const { revision } = await create('Write docs', { description: 'v1' });
    await updateTask(store, 'devlog', 'DEV-001', { description: 'mine', revision }, uiActor);
    await expect(updateTask(store, 'devlog', 'DEV-001', { description: 'theirs', revision }, agent)).rejects.toThrow('changed since');
    await expect(updateTask(store, 'devlog', 'DEV-001', { description: 'theirs' }, agent)).rejects.toThrow('get_task first');
    expect((await getTask(store, 'devlog', 'DEV-001')).description).toBe('mine');
  });

  it('moves a task next to another one, without a history line for reordering alone', async () => {
    await create('a');
    await create('b');
    await create('c');
    await updateTask(store, 'devlog', 'DEV-003', { beforeId: 'DEV-001' }, uiActor);
    expect(await ids()).toEqual(['DEV-003', 'DEV-001', 'DEV-002']);
    await updateTask(store, 'devlog', 'DEV-003', { beforeId: null }, uiActor);
    expect(await ids()).toEqual(['DEV-001', 'DEV-002', 'DEV-003']);
    expect((await getTask(store, 'devlog', 'DEV-003')).history).toHaveLength(1);
  });

  it('records completing and renaming a subtask', async () => {
    await create('Parent', { subtasks: ['step'] });
    await updateSubtask(store, 'devlog', 'DEV-001', 'DEV-001_s1', { done: true }, uiActor);
    const { history, subtasks } = await getTask(store, 'devlog', 'DEV-001');
    expect(subtasks[0].done).toBe(true);
    expect(history[0]).toMatchObject({ actor: 'you', text: 'Completed subtask “step”' });
  });

  describe('groups', () => {
    const groups = async () => (await listTasks(store, 'devlog')).map((t) => t.group);

    it('puts a task in no group until one is named, and moves it', async () => {
      expect((await create('Build search')).group).toBe('Untitled');
      await updateTask(store, 'devlog', 'DEV-001', { group: 'Search' }, agent);
      expect(await getTask(store, 'devlog', 'DEV-001')).toMatchObject({ group: 'Search', history: [{ text: 'Moved from the group “Untitled” to “Search”' }, {}] });
    });

    it('takes a name in other letters for the group that is there', async () => {
      await create('Build search', { group: 'Search' });
      await create('Rank results', { group: 'search' });
      await create('Write docs', { group: 'untitled' });
      await updateTask(store, 'devlog', 'DEV-003', { group: 'SEARCH' }, agent);
      expect(await groups()).toEqual(['Search', 'Search', 'Search']);
    });

    it('renames a group with all its tasks, which did not change themselves', async () => {
      const { updated } = await create('Build search');
      await create('Rank results');
      await create('Write docs', { group: 'Docs' });
      expect(await renameGroup(store, 'devlog', { group: 'Untitled', name: 'Search' }, uiActor)).toEqual({ group: 'Search' });
      expect(await groups()).toEqual(['Search', 'Search', 'Docs']);
      expect(await getTask(store, 'devlog', 'DEV-001')).toMatchObject({ updated, history: { length: 1 } });
    });

    it('changes only the letters of a name, and joins two groups under one', async () => {
      await create('Build search', { group: 'search' });
      await create('Write docs', { group: 'Docs' });
      await renameGroup(store, 'devlog', { group: 'search', name: 'Search' }, uiActor);
      expect(await groups()).toEqual(['Search', 'Docs']);
      await renameGroup(store, 'devlog', { group: 'Search', name: 'docs' }, uiActor);
      expect(await groups()).toEqual(['Docs', 'Docs']);
      await expect(renameGroup(store, 'devlog', { group: 'Search', name: 'x' }, uiActor)).rejects.toThrow('Group “Search” not found');
    });
  });

  describe('changelog', () => {
    const log = (text: string, fields = {}, actor = agent) => createChangelogEntry(store, 'devlog', 'DEV-001', createChangelogEntrySchema.parse({ text, ...fields }), actor);

    beforeEach(async () => {
      await create('Build search');
    });

    it('keeps what changed with its commits, the day and who wrote it', async () => {
      await log('Search finds other word forms', { commits: ['acme/web@a1b2c3d', 'api@0f9e8d7'] });
      await log('The first sketch', { date: '2026-12-01' }, uiActor);
      const { changelog, history } = await getTask(store, 'devlog', 'DEV-001');
      expect(changelog).toEqual([
        { id: 'DEV-001_c1', date: localDate(), by: 'claude-code', text: 'Search finds other word forms', commits: ['acme/web@a1b2c3d', 'api@0f9e8d7'] },
        { id: 'DEV-001_c2', date: '2026-12-01', by: 'you', text: 'The first sketch', commits: [] },
      ]);
      expect(history[1].text).toBe('Added to the changelog: “Search finds other word forms” (acme/web@a1b2c3d, api@0f9e8d7)');
    });

    it('changes only what is sent, and records nothing when nothing changed', async () => {
      await log('Search finds typos', { commits: ['a1b2c3d'] });
      const edited = await updateChangelogEntry(store, 'devlog', 'DEV-001', 'DEV-001_c1', { text: 'Search corrects typos' }, agent);
      expect(edited.changelog).toMatchObject([{ text: 'Search corrects typos', commits: ['a1b2c3d'] }]);
      await updateChangelogEntry(store, 'devlog', 'DEV-001', 'DEV-001_c1', { commits: ['a1b2c3d'] }, uiActor);
      expect(await getTask(store, 'devlog', 'DEV-001')).toMatchObject({ changelog: [{ by: 'claude-code' }], history: { length: 3 } });
    });

    it('never reuses the ID of a deleted entry', async () => {
      await log('One');
      await deleteChangelogEntry(store, 'devlog', 'DEV-001', 'DEV-001_c1', agent);
      expect((await log('Two')).changelog.map((c) => c.id)).toEqual(['DEV-001_c2']);
    });

    it('lets the developer change an agent\'s entry, which is then theirs to keep', async () => {
      await log('Search is fast');
      await updateChangelogEntry(store, 'devlog', 'DEV-001', 'DEV-001_c1', { text: 'Search answers in 20 ms' }, uiActor);
      await expect(updateChangelogEntry(store, 'devlog', 'DEV-001', 'DEV-001_c1', { text: 'Search is fast' }, agent)).rejects.toThrow('The developer wrote DEV-001_c1');
      await expect(deleteChangelogEntry(store, 'devlog', 'DEV-001', 'DEV-001_c1', agent)).rejects.toThrow('The developer wrote DEV-001_c1');
      expect((await deleteChangelogEntry(store, 'devlog', 'DEV-001', 'DEV-001_c1', uiActor)).changelog).toEqual([]);
    });

    it.each([
      ['a1b2c3d', 'a1b2c3d'],
      ['web@a1b2c3d', 'web@a1b2c3d'],
      [' https://github.com/acme/web.app/commit/a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0#diff-1 ', 'acme/web.app@a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0'],
      ['https://github.com/acme/web/pull/45/commits/a1b2c3d', 'acme/web@a1b2c3d'],
    ])('takes the commit %j', (typed, kept) => {
      expect(createChangelogEntrySchema.parse({ text: 'x', commits: [typed] }).commits).toEqual([kept]);
    });

    it.each(['a1b2c3', 'main', 'a/b/c@a1b2c3d', 'a1b2c3d | x', 'a1b2c3d, e4f5a6b', 'https://example.com/commit/a1b2c3d'])('refuses the commit %j', (typed) => {
      expect(createChangelogEntrySchema.safeParse({ text: 'x', commits: [typed] }).success).toBe(false);
    });
  });

  describe('questions', () => {
    const OPTIONS = ['In the sidebar', 'In the header'];
    const ask = (question: string, fields = {}) => askQuestion(store, 'devlog', 'DEV-001', askQuestionSchema.parse({ question, ...fields }), agent);
    const answer = (id: string, given: object | null, actor = uiActor) =>
      updateQuestion(store, 'devlog', 'DEV-001', id, updateQuestionSchema.parse({ answer: given && answerSchema.parse(given) }), actor);

    beforeEach(async () => {
      await create('Build navigation');
    });

    it('keeps what an agent asked with the options it weighed, and asks with a new task too', async () => {
      await ask('Where does the switcher go?', { options: OPTIONS, recommended: 1 });
      const { questions, history } = await getTask(store, 'devlog', 'DEV-001');
      expect(questions).toEqual([
        { id: 'DEV-001_q1', date: localDate(), by: 'claude-code', text: 'Where does the switcher go?', options: OPTIONS, recommended: 1, answer: null },
      ]);
      expect(history[0].text).toBe('Asked “Where does the switcher go?”');
      const created = await createTask(store, 'devlog', createTaskSchema.parse({ title: 'Build search', questions: [{ question: 'Search the trash too?' }] }), agent);
      expect(created.questions).toMatchObject([{ id: 'DEV-002_q1', text: 'Search the trash too?', options: [], answer: null }]);
      expect((await getTask(store, 'devlog', 'DEV-002')).history.map((event) => event.text)).toEqual(['Asked “Search the trash too?”', 'Created “Build search” in Todo']);
    });

    it("records the developer's answer: an option, their words, or both", async () => {
      await ask('Where does the switcher go?', { options: OPTIONS, recommended: 1 });
      const answered = await answer('DEV-001_q1', { choice: 2, text: 'The sidebar is full' });
      expect(answered.questions[0].answer).toEqual({ choice: 2, text: 'The sidebar is full', date: localDate(), by: 'you' });
      expect((await getTask(store, 'devlog', 'DEV-001')).history[0].text).toBe('Answered “Where does the switcher go?” with “In the header”: The sidebar is full');
      await answer('DEV-001_q1', { choice: 2, text: 'The sidebar is full' });
      expect((await getTask(store, 'devlog', 'DEV-001')).history).toHaveLength(3);
      expect((await answer('DEV-001_q1', null)).questions[0].answer).toBeNull();
    });

    it('refuses an answer with nothing in it, or an option that is not there', async () => {
      await ask('Where does the switcher go?', { options: OPTIONS });
      expect(answerSchema.safeParse({ text: '  ' }).success).toBe(false);
      await expect(answer('DEV-001_q1', { choice: 3 })).rejects.toThrow('DEV-001_q1 has 2 options to choose from');
      expect(askQuestionSchema.safeParse({ question: 'Which?', options: ['Only one'] }).success).toBe(false);
      expect(askQuestionSchema.safeParse({ question: 'Which?', options: OPTIONS, recommended: 3 }).success).toBe(false);
    });

    it("lets an agent pass on what the developer told it, but never change the developer's own answer", async () => {
      await ask('Where does the switcher go?', { options: OPTIONS });
      await answer('DEV-001_q1', { choice: 1 }, agent);
      expect((await getTask(store, 'devlog', 'DEV-001')).history[0].text).toBe('Passed on the answer to “Where does the switcher go?” with “In the sidebar”');
      expect((await answer('DEV-001_q1', { choice: 1, text: 'For now' }, agent)).questions[0].answer).toMatchObject({ by: 'claude-code', text: 'For now' });
      await answer('DEV-001_q1', { choice: 2 });
      await expect(answer('DEV-001_q1', { choice: 1 }, agent)).rejects.toThrow('The developer answered DEV-001_q1');
    });

    it('lets an agent reword or withdraw only an open question of its own', async () => {
      await ask('Where does the switcher go?', { options: OPTIONS, recommended: 2 });
      const reworded = await updateQuestion(store, 'devlog', 'DEV-001', 'DEV-001_q1', updateQuestionSchema.parse({ options: ['In the sidebar', 'In a menu'] }), agent);
      expect(reworded.questions[0]).toMatchObject({ options: ['In the sidebar', 'In a menu'], recommended: 2 });
      await answer('DEV-001_q1', { choice: 1 }, agent);
      await expect(updateQuestion(store, 'devlog', 'DEV-001', 'DEV-001_q1', { question: 'Where?' }, agent)).rejects.toThrow('DEV-001_q1 is answered');
      await expect(deleteQuestion(store, 'devlog', 'DEV-001', 'DEV-001_q1', agent)).rejects.toThrow('DEV-001_q1 is answered');
      expect((await deleteQuestion(store, 'devlog', 'DEV-001', 'DEV-001_q1', uiActor)).questions).toEqual([]);
      expect((await ask('Again?')).questions.map((q) => q.id)).toEqual(['DEV-001_q2']);
      expect((await deleteQuestion(store, 'devlog', 'DEV-001', 'DEV-001_q2', agent)).questions).toEqual([]);
    });

    it('drops a pick that no longer points at an option', async () => {
      await ask('Where does the switcher go?', { options: [...OPTIONS, 'Nowhere'], recommended: 3 });
      const reworded = await updateQuestion(store, 'devlog', 'DEV-001', 'DEV-001_q1', { options: OPTIONS }, agent);
      expect(reworded.questions[0].recommended).toBeNull();
    });
  });
});
