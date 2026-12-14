import { describe, expect, it } from 'vitest';
import { parseTasks, renderTasks, type Task } from './tasksText';

const FILE = 'tasks.md';

const task = (fields: Partial<Task> = {}): Task => ({
  id: 'DEV-001',
  title: 'Improve project navigation',
  description: 'Improve the way users navigate between projects.',
  status: 'in-progress',
  priority: 'high',
  created: '2026-12-14',
  updated: null,
  due: null,
  completed: null,
  subtasks: [],
  nextSubtask: 1,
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
    expect(renderTasks('devlog', { next: 2, tasks: [task({ subtasks, nextSubtask: 3 })] })).toBe(`---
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
---

# Improve project navigation

## Description

Improve the way users navigate between projects.

## Subtasks

- [x] DEV-001_s1 - Design the project switcher
- [ ] DEV-001_s2 - Implement project navigation
`);
  });

  it.each([
    ['a rule above a key: value line', 'Before\n\n---\nid: DEV-777\n---\n\nAfter'],
    ['headings of its own', '# Big\n\n## Description\n\nNested'],
    ['a checklist under "Subtasks"', 'Plan:\n\n## Subtasks\n\n- [ ] not a real one'],
    ['nothing', ''],
  ])('brings back a description with %s', (_name, description) => {
    const { tasks } = roundTrip(task({ description }), task({ id: 'DEV-002' }));
    expect(tasks).toHaveLength(2);
    expect(tasks[0].subtasks).toEqual([]);
    expect(tasks[0].description.replace(/\n+/g, '\n')).toBe(description.replace(/\n+/g, '\n'));
  });

  it('brings back titles that mean something in YAML, and fields added by hand', () => {
    const original = task({ title: 'fix: "quotes" # and — 100%: yes', extra: { area: 'board', tags: ['ui', 'dnd'] } });
    expect(roundTrip(original).tasks[0]).toEqual(original);
  });

  it('gives a subtask typed by hand the next free ID', () => {
    const text = renderTasks('devlog', { next: 2, tasks: [task({ nextSubtask: 5 })] });
    expect(parseTasks(`${text}\n## Subtasks\n\n- [ ] Write the docs\n`, FILE).tasks[0]).toMatchObject({
      subtasks: [{ id: 'DEV-001_s5', title: 'Write the docs', done: false }],
      nextSubtask: 6,
    });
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
