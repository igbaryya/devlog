import { describe, expect, it } from 'vitest';
import type { CheckIn, Task } from '@/lib/api';
import { monthGrid, shiftMonth } from '@/lib/calendar';
import { askedNow, averageSatisfaction, partOfDay } from '@/lib/checkIn';
import { BLANK_ENTRY, sectionOf, withoutEmptySections } from '@/lib/journal';
import { marble } from '@/lib/marbling';
import { slugify } from '@/lib/projects';
import { actorLabel, filterTasks, moveTask, NO_FILTER, tasksIn } from '@/lib/tasks';

const task = (id: string, fields: Partial<Task> = {}): Task => ({
  id, title: `Task ${id}`, description: '', status: 'todo', priority: 'medium', created: '2026-12-14', updated: null, due: null, completed: null, subtasks: [], revision: '', ...fields,
});

describe('tasks', () => {
  const tasks = [task('A'), task('B'), task('C', { status: 'done' })];

  it('moves a task before another one, to the end, or just to another status', () => {
    expect(moveTask(tasks, 'B', 'todo', 'A').map((t) => t.id)).toEqual(['B', 'A', 'C']);
    expect(moveTask(tasks, 'A', 'backlog', null).map((t) => [t.id, t.status])).toEqual([['B', 'todo'], ['C', 'done'], ['A', 'backlog']]);
    expect(moveTask(tasks, 'A', 'done').map((t) => t.id)).toEqual(['A', 'B', 'C']);
  });

  it('shows the latest finished task first', () => {
    const done = [task('A', { status: 'done', completed: '2026-12-01' }), task('B', { status: 'done', completed: '2026-12-02' })];
    expect(tasksIn(done, 'done').map((t) => t.id)).toEqual(['B', 'A']);
  });

  it('finds every word of a search, in any order and also in subtasks', () => {
    const board = task('D', { title: 'Build the board', subtasks: [{ id: 'D_s1', title: 'Drag cards', done: false }] });
    expect(filterTasks([...tasks, board], { ...NO_FILTER, search: 'drag BOARD' })).toEqual([board]);
  });

  it('names an agent readably', () => {
    expect(['you', 'claude-code'].map(actorLabel)).toEqual(['You', 'Claude Code']);
  });
});

describe('journal', () => {
  it('finds a section, and leaves out the ones still empty', () => {
    const content = BLANK_ENTRY.replace('## Challenges\n', '## Challenges\n\nA slow search.\n');
    expect(sectionOf(content, 'Challenges')).toBe('A slow search.');
    expect(sectionOf(content, 'Overview')).toBeNull();
    expect(withoutEmptySections(content)).toBe('## Challenges\n\nA slow search.');
    expect(withoutEmptySections(BLANK_ENTRY)).toBe('');
  });
});

describe('check-in', () => {
  const checkIn = (fields: Partial<CheckIn>): CheckIn => ({ project: 'devlog', date: '2026-12-15', plan: null, reflection: null, satisfaction: null, updated: null, ...fields });

  it('asks for the plan until the evening, then how the day went', () => {
    expect([4, 5, 16, 17, 23].map((hour) => askedNow(hour, null))).toEqual([null, 'plan', 'plan', 'reflection', 'reflection']);
  });

  it('doesn\'t ask what is answered already', () => {
    expect(askedNow(9, checkIn({ plan: 'Ship it.' }))).toBeNull();
    expect(askedNow(18, checkIn({ plan: 'Ship it.' }))).toBe('reflection');
    expect(askedNow(18, checkIn({ satisfaction: 4 }))).toBeNull();
    expect(askedNow(18, checkIn({ reflection: 'Shipped.' }))).toBeNull();
  });

  it('greets by the part of the day', () => {
    expect([4, 5, 12, 17, 22].map(partOfDay)).toEqual(['night', 'morning', 'afternoon', 'evening', 'night']);
  });

  it('averages only the days that were rated', () => {
    const days = [5, null, 4, 4].map((satisfaction, i) => ({ date: `2026-12-0${i + 1}`, satisfaction }));
    expect(averageSatisfaction(days)?.label).toBe('Good');
    expect(averageSatisfaction([{ date: '2026-12-01', satisfaction: null }])).toBeNull();
  });
});

describe('calendar', () => {
  it('lays out whole weeks from either first day', () => {
    // December 1, 2026 is a Tuesday.
    expect(monthGrid('2026-12', 0).slice(0, 4)).toEqual([null, null, '2026-12-01', '2026-12-02']);
    expect(monthGrid('2026-12', 1).slice(0, 2)).toEqual([null, '2026-12-01']);
    expect(monthGrid('2026-12', 1).length % 7).toBe(0);
  });

  it('steps across a year', () => {
    expect([shiftMonth('2026-12', 1), shiftMonth('2026-01', -1)]).toEqual(['2027-01', '2025-12']);
  });
});

describe('slugify', () => {
  it.each([['My App 2', 'my-app-2'], ['  Café — Über  ', 'cafe-uber'], ['مشروع', '']])('%s → "%s"', (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });
});

describe('marbling', () => {
  /** Shoelace formula over the points of a path. */
  const areaOf = (path: string) => {
    const points = path.slice(1, -1).split('L').map((pair) => pair.split(' ').map(Number));
    return Math.abs(points.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = points[(i + 1) % points.length];
      return sum + x * nextY - nextX * y;
    }, 0)) / 2;
  };

  it('keeps the area of every drop, however far the later ones push it', () => {
    const radii = [80, 50, 120];
    const rings = marble([[0, 0]], radii);
    expect(rings.map((ring) => ring.inked)).toEqual([true, false, true]);
    rings.forEach((ring, i) => {
      // An outline holds its own drop and all that landed inside it since.
      const held = radii.slice(i).reduce((sum, radius) => sum + Math.PI * radius ** 2, 0);
      expect(areaOf(ring.path) / held).toBeCloseTo(1, 2);
    });
  });
});
