import { describe, expect, it } from 'vitest';
import { parseTasks, renderTasks, type Task } from './tasksText';

const FILE = 'tasks.md';

const task = (fields: Partial<Task> = {}): Task => ({
  id: 'DEV-001',
  title: 'Improve project navigation',
  description: 'Improve the way users navigate between projects.',
  status: 'in-progress',
  priority: 'high',
  group: 'Untitled',
  created: '2026-12-14',
  updated: null,
  due: null,
  completed: null,
  release: null,
  subtasks: [],
  nextSubtask: 1,
  questions: [],
  nextQuestion: 1,
  changelog: [],
  nextChange: 1,
  extra: {},
  ...fields,
});

const roundTrip = (...tasks: Task[]) => parseTasks(renderTasks('devlog', { next: 9, tasks }), FILE);

describe('tasks.md', () => {
  it('reads as the documented format', () => {
    const subtasks = [
      { id: 'DEV-001_s1', title: 'Design the project switcher', done: true },
      { id: 'DEV-001_s2', title: 'Implement project navigation', done: false },
    ];
    const changelog = [
      { id: 'DEV-001_c1', date: '2026-12-14', by: 'claude-code', text: 'The switcher opens with a key', commits: ['acme/web@a1b2c3d', 'api@0f9e8d7'] },
      { id: 'DEV-001_c2', date: null, by: 'you', text: 'Agreed the design', commits: [] },
    ];
    const questions = [
      {
        id: 'DEV-001_q1',
        date: '2026-12-14',
        by: 'claude-code',
        text: 'Where does the switcher go?',
        options: ['In the sidebar', 'In the header'],
        recommended: 1,
        answer: { choice: 2, text: 'Where people look first.\n\nThe sidebar is full.', date: '2026-12-15', by: 'you' },
      },
      { id: 'DEV-001_q2', date: '2026-12-15', by: 'claude-code', text: 'Should it remember the last project?', options: [], recommended: null, answer: null },
    ];
    expect(renderTasks('devlog', { next: 2, tasks: [task({ subtasks, nextSubtask: 3, questions, nextQuestion: 3, changelog, nextChange: 3 })] })).toBe(`---
project: devlog
next: 2
---

# Tasks

---
id: DEV-001
title: Improve project navigation
status: in-progress
priority: high
created: 2026-12-14
next_subtask: 3
next_question: 3
next_change: 3
---

# Improve project navigation

## Description

Improve the way users navigate between projects.

## Questions

- DEV-001_q1 | 2026-12-14 | claude-code | Where does the switcher go?
  1. In the sidebar (recommended)
  2. In the header
  > 2026-12-15 | you | 2 | Where people look first.
  >
  > The sidebar is full.
- DEV-001_q2 | 2026-12-15 | claude-code | Should it remember the last project?

## Subtasks

- [x] DEV-001_s1 - Design the project switcher
- [ ] DEV-001_s2 - Implement project navigation

## Changelog

- DEV-001_c1 | 2026-12-14 | claude-code | acme/web@a1b2c3d, api@0f9e8d7 | The switcher opens with a key
- DEV-001_c2 | - | you | - | Agreed the design
`);
  });

  it.each([
    ['a rule above a key: value line', 'Before\n\n---\nid: DEV-777\n---\n\nAfter'],
    ['headings of its own', '# Big\n\n## Description\n\nNested'],
    ['a checklist under "Subtasks"', 'Plan:\n\n## Subtasks\n\n- [ ] not a real one'],
    ['a list under "Changelog"', 'Plan:\n\n## Changelog\n\n- not a real one'],
    ['both of those', '## Subtasks\n\n- [ ] not real\n\n## Changelog\n\n- not real either'],
    ['a list under "Questions"', 'Plan:\n\n## Questions\n\n- not a real one?\n  1. nor this'],
    ['all three', '## Questions\n\n- not real?\n\n## Subtasks\n\n- [ ] not real\n\n## Changelog\n\n- not real either'],
    ['nothing', ''],
  ])('brings back a description with %s', (_name, description) => {
    const { tasks } = roundTrip(task({ description }), task({ id: 'DEV-002' }));
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({ questions: [], subtasks: [], changelog: [] });
    expect(tasks[0].description.replace(/\n+/g, '\n')).toBe(description.replace(/\n+/g, '\n'));
  });

  it('brings back titles that mean something in YAML, and fields added by hand', () => {
    const original = task({ title: 'fix: "quotes" # and — 100%: yes', extra: { area: 'board', tags: ['ui', 'dnd'] } });
    expect(roundTrip(original).tasks[0]).toEqual(original);
  });

  it('keeps the group, and leaves it out of the file for a task in none', () => {
    const grouped = task({ group: 'Release 2: search' });
    expect(roundTrip(grouped).tasks[0]).toEqual(grouped);
    expect(renderTasks('devlog', { next: 2, tasks: [task()] })).not.toContain('group:');
  });

  it('gives a subtask typed by hand the next free ID', () => {
    const text = renderTasks('devlog', { next: 2, tasks: [task({ nextSubtask: 5 })] });
    expect(parseTasks(`${text}\n## Subtasks\n\n- [ ] Write the docs\n`, FILE).tasks[0]).toMatchObject({
      subtasks: [{ id: 'DEV-001_s5', title: 'Write the docs', done: false }],
      nextSubtask: 6,
    });
  });

  it('brings back a changelog, also with a | in its text and without subtasks', () => {
    const changelog = [{ id: 'DEV-001_c4', date: '2026-12-14', by: 'claude-code', text: 'Types are a | b now - DEV-001_c9', commits: ['a1b2c3d'] }];
    const original = task({ changelog, nextChange: 5 });
    expect(roundTrip(original).tasks[0]).toEqual(original);
  });

  it('takes a changelog line typed by hand as the developer\'s, and leaves the subtasks alone', () => {
    const text = renderTasks('devlog', { next: 2, tasks: [task({ subtasks: [{ id: 'DEV-001_s1', title: 'Step', done: true }], nextSubtask: 2 })] });
    expect(parseTasks(`${text}\n## Changelog\n\n- Moved the menu\n`, FILE).tasks[0]).toMatchObject({
      subtasks: [{ id: 'DEV-001_s1' }],
      changelog: [{ id: 'DEV-001_c1', date: null, by: 'you', text: 'Moved the menu', commits: [] }],
      nextChange: 2,
    });
  });

  it('brings back questions before the subtasks, also open ones and one answered in words alone', () => {
    const questions = [
      { id: 'DEV-001_q2', date: '2026-12-14', by: 'claude-code', text: 'Keep a | in the text?', options: ['Yes | of course', 'No'], recommended: null, answer: null },
      { id: 'DEV-001_q5', date: '2026-12-14', by: 'claude-code', text: 'Which colour?', options: [], recommended: null, answer: { choice: null, text: 'Blue', date: '2026-12-15', by: 'claude-code' } },
    ];
    const original = task({ questions, nextQuestion: 6, subtasks: [{ id: 'DEV-001_s1', title: 'Step', done: false }], nextSubtask: 2 });
    expect(roundTrip(original).tasks[0]).toEqual(original);
  });

  it("takes a question typed by hand as the developer's, with its options, its pick and the answer under it", () => {
    const text = renderTasks('devlog', { next: 2, tasks: [task({ nextQuestion: 3 })] });
    const typed = '\n## Questions\n\n- Should guests see prices?\n  1. Yes\n  2. No (recommended)\n  > Yes, always\n  > from the first page\n';
    expect(parseTasks(`${text}${typed}`, FILE).tasks[0]).toMatchObject({
      description: 'Improve the way users navigate between projects.',
      questions: [
        {
          id: 'DEV-001_q3',
          date: null,
          by: 'you',
          text: 'Should guests see prices?',
          options: ['Yes', 'No'],
          recommended: 2,
          answer: { choice: null, text: 'Yes, always\nfrom the first page', date: null, by: 'you' },
        },
      ],
      nextQuestion: 4,
    });
  });

  it('chooses no option when the number of the answer points past them', () => {
    const text = `${renderTasks('devlog', { next: 2, tasks: [task()] })}\n## Questions\n\n- DEV-001_q1 | 2026-12-14 | claude-code | Which?\n  1. This\n  2. That\n  > 2026-12-15 | you | 3 | The other\n`;
    expect(parseTasks(text, FILE).tasks[0].questions[0].answer).toEqual({ choice: null, text: 'The other', date: '2026-12-15', by: 'you' });
  });

  it('never counts below the IDs in use, even when the header was lost', () => {
    const text = renderTasks('devlog', { next: 5, tasks: [task({ id: 'DEV-004' })] });
    expect(parseTasks(text.slice(text.indexOf('---\nid:')), FILE).next).toBe(5);
  });

  it('names the file and the task when a status makes no sense', () => {
    const text = renderTasks('devlog', { next: 2, tasks: [task()] }).replace('in-progress', 'doing');
    expect(() => parseTasks(text, FILE)).toThrow(/tasks\.md: DEV-001 has the status "doing"/);
  });
});
