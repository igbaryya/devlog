import { describe, expect, it } from 'vitest';
import type { Bug, CheckIn, Milestone, Question, Release, Task } from '@/lib/api';
import { addTags, filterBugs, groupBugs, isBroken, NO_BUG_FILTER, tagsIn } from '@/lib/bugs';
import { monthGrid, shiftMonth } from '@/lib/calendar';
import { askedNow, averageSatisfaction, partOfDay, pastDayTitle } from '@/lib/checkIn';
import { BLANK_ENTRY, sectionOf, withoutEmptySections } from '@/lib/journal';
import { byDay, countChanges, findChanges } from '@/lib/changelog';
import { byRepo, describeCommit, parseCommits } from '@/lib/commits';
import { marble } from '@/lib/marbling';
import { draftNotes, findRelease, formatWindow, goalExcerpt, milestoneState, releaseTiming, spanOf, suggestedDays, workIn } from '@/lib/milestones';
import { slugify } from '@/lib/projects';
import { shiftDay } from '@/lib/time';
import { answeredBy, chosenOption, nextWaiting, startAt, waitingLabel, withAnswer } from '@/lib/questions';
import {
  actorLabel, filterTasks, groupNames, groupTasks, moveTask, nextSort, NO_FILTER, percent, progressOf, sortTasks, statusCounts, tasksIn, type SortColumn,
} from '@/lib/tasks';

const task = (id: string, fields: Partial<Task> = {}): Task => ({
  id, title: `Task ${id}`, description: '', status: 'todo', priority: 'medium', group: 'Untitled', release: null, created: '2026-12-14', updated: null, due: null, completed: null, subtasks: [], questions: [], changelog: [], revision: '', ...fields,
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

  it('finds a task by the commit in its changelog', () => {
    const logged = task('E', { changelog: [{ id: 'E_c1', date: null, by: 'you', text: 'Cards can be dragged', commits: ['acme/web@a1b2c3d'] }] });
    expect(filterTasks([...tasks, logged], { ...NO_FILTER, search: 'a1b2c3d' })).toEqual([logged]);
  });

  describe('groups', () => {
    const grouped = [task('A'), task('B', { group: 'Release 10' }), task('C', { group: 'Release 9' }), task('D', { group: 'Release 10' })];

    it('lists them by name with the tasks in none last, and keeps the order inside', () => {
      expect(groupTasks(grouped).map(({ group, tasks }) => [group, ...tasks.map((t) => t.id)])).toEqual([['Release 9', 'C'], ['Release 10', 'B', 'D'], ['Untitled', 'A']]);
    });

    it('always offers a way out of a group, but only lists groups with tasks', () => {
      expect(groupNames([grouped[1]])).toEqual(['Release 10', 'Untitled']);
      expect(groupTasks([grouped[1]]).map(({ group }) => group)).toEqual(['Release 10']);
      expect(groupTasks([])).toEqual([{ group: 'Untitled', tasks: [] }]);
    });

    it('finds tasks by their group', () => {
      expect(filterTasks(grouped, { ...NO_FILTER, search: 'release 9' }).map((t) => t.id)).toEqual(['C']);
    });
  });

  it('tells how far the work is, and what is left', () => {
    const work = [task('A', { status: 'done' }), task('B', { status: 'in-progress' }), task('C', { status: 'in-review' }), task('D', { status: 'blocked' })];
    expect(progressOf(statusCounts(work))).toEqual({ total: 4, done: 1, moving: 2, left: 3, summary: '1 of 4 done, 2 under way, 1 blocked' });
    expect(progressOf(statusCounts([]))).toEqual({ total: 0, done: 0, moving: 0, left: 0, summary: '0 of 0 done' });
    expect([percent(1, 4), percent(3, 0)]).toEqual([25, 0]);
  });

  describe('sorting the list', () => {
    const listed = [
      task('T-9', { title: 'beta', priority: 'high', status: 'blocked', due: '2026-12-20' }),
      task('T-10', { title: 'Alpha', priority: 'low', status: 'in-progress' }),
      task('T-2', { title: 'Gamma', priority: 'urgent', status: 'backlog', due: '2026-12-16' }),
      task('T-1', { title: 'Delta', priority: 'high', status: 'in-progress' }),
    ];
    const ids = (column: SortColumn, descending: boolean) => sortTasks(listed, { column, descending }).map((t) => t.id);

    it('goes by what a value means, and keeps the list order between equal ones', () => {
      expect(ids('id', false)).toEqual(['T-1', 'T-2', 'T-9', 'T-10']);
      expect(ids('title', false)).toEqual(['T-10', 'T-9', 'T-1', 'T-2']);
      expect(ids('priority', false)).toEqual(['T-10', 'T-1', 'T-9', 'T-2']);
      expect(ids('priority', true)).toEqual(['T-2', 'T-1', 'T-9', 'T-10']);
      expect(ids('status', false)).toEqual(['T-2', 'T-10', 'T-1', 'T-9']);
    });

    it('leaves tasks without a due date last either way', () => {
      expect(ids('due', false)).toEqual(['T-2', 'T-9', 'T-10', 'T-1']);
      expect(ids('due', true)).toEqual(['T-9', 'T-2', 'T-10', 'T-1']);
    });

    it('shows what needs attention first when nothing is sorted', () => {
      expect(sortTasks(listed, null).map((t) => t.id)).toEqual(['T-10', 'T-1', 'T-9', 'T-2']);
    });

    it('goes from ascending to descending and back, and starts over on another column', () => {
      const ascending = nextSort(null, 'due');
      const descending = nextSort(ascending, 'due');
      expect([ascending, descending, nextSort(descending, 'due')]).toEqual([{ column: 'due', descending: false }, { column: 'due', descending: true }, null]);
      expect(nextSort(descending, 'title')).toEqual({ column: 'title', descending: false });
    });
  });

  it('names an agent readably', () => {
    expect(['you', 'claude-code'].map(actorLabel)).toEqual(['You', 'Claude Code']);
  });
});

describe('changelog', () => {
  const change = (id: string, date: string | null, text: string, commits: string[] = []) => ({ id, date, by: 'you', text, commits });
  const tasks = [
    task('A', { title: 'Currency', changelog: [change('A_c1', '2026-12-10', 'Rates'), change('A_c2', '2026-12-14', 'Switcher', ['acme/web@a1b2c3d']), change('A_c3', '2026-12-14', 'Rounding')] }),
    task('B', { title: 'Nothing logged' }),
    task('C', { title: 'Receipts', changelog: [change('C_c1', null, 'By hand'), change('C_c2', '2026-12-15', 'Sent by email')] }),
  ];
  const ids = (changes: ReturnType<typeof findChanges>) => changes.map(({ task, entries }) => [task.id, ...entries.map((entry) => entry.id)]);

  it('puts changes under their tasks, the task changed last first', () => {
    expect(ids(findChanges(tasks, ''))).toEqual([['C', 'C_c2', 'C_c1'], ['A', 'A_c3', 'A_c2', 'A_c1']]);
  });

  it('finds them by commit, text or task', () => {
    expect(ids(findChanges(tasks, 'a1b2c3d'))).toEqual([['A', 'A_c2']]);
    expect(ids(findChanges(tasks, 'receipts email'))).toEqual([['C', 'C_c2']]);
    expect(ids(findChanges(tasks, 'currency'))).toEqual([['A', 'A_c3', 'A_c2', 'A_c1']]);
  });

  it('shows a task under each day it changed, and those without a date last', () => {
    expect(byDay(findChanges(tasks, '')).map(({ date, changes }) => [date, ...ids(changes).flat()])).toEqual([
      ['2026-12-15', 'C', 'C_c2'],
      ['2026-12-14', 'A', 'A_c3', 'A_c2'],
      ['2026-12-10', 'A', 'A_c1'],
      [null, 'C', 'C_c1'],
    ]);
  });

  it('counts the changes, not their tasks', () => {
    expect(countChanges(findChanges(tasks, ''))).toBe(5);
    expect(countChanges([])).toBe(0);
  });
});

describe('commits', () => {
  it.each([
    ['a1b2c3d4e5f6', null, 'a1b2c3d', null],
    ['web.app@a1b2c3d', 'web.app', 'a1b2c3d', null],
    ['acme/web@a1b2c3d4e5f6', 'web', 'a1b2c3d', 'https://github.com/acme/web/commit/a1b2c3d4e5f6'],
  ])('shows %s short, and opens it when the owner is known', (commit, repo, hash, url) => {
    expect(describeCommit(commit)).toEqual({ commit, repo, hash, url });
  });

  it('puts commits of the same repository together, in the order they were logged', () => {
    const grouped = byRepo(['acme/web@a1b2c3d', 'docs@c0ffee1', '0f9e8d7', 'acme/web@b2c3d4e']);
    expect(grouped.map(({ repo, commits }) => [repo, ...commits.map(({ hash }) => hash)])).toEqual([
      ['web', 'a1b2c3d', 'b2c3d4e'],
      ['docs', 'c0ffee1'],
      [null, '0f9e8d7'],
    ]);
  });

  it('reads several, however they are kept apart', () => {
    expect(parseCommits(' a1b2c3d, web@0f9e8d7  c0ffee1,')).toEqual(['a1b2c3d', 'web@0f9e8d7', 'c0ffee1']);
    expect(parseCommits('')).toEqual([]);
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

  it('names a day gone by by how it went, or by what is missing', () => {
    expect(pastDayTitle(checkIn({ plan: 'Ship it.', satisfaction: 4 }))).toBe('A good day');
    expect(pastDayTitle(checkIn({ reflection: 'Shipped.' }))).toBe('How the day went');
    expect(pastDayTitle(checkIn({ plan: 'Ship it.' }))).toBe('The day wasn’t closed');
    expect(pastDayTitle(null)).toBe('No check-in that day');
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

  it('moves a day across months and years', () => {
    expect([shiftDay('2026-12-31', 1), shiftDay('2026-03-01', -1), shiftDay('2026-12-19', 0)]).toEqual(['2027-01-01', '2026-02-28', '2026-12-19']);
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

const bug = (number: number, fields: Partial<Bug> = {}): Bug => ({
  id: `bug_devlog-${number}`, title: `Bug ${number}`, description: '', status: 'open', severity: 'medium', task: null, release: null, tags: [], created: '2026-12-19', updated: null, resolved: null, questions: [], changelog: [], revision: '', ...fields,
});

describe('bugs', () => {
  it('lists them under their status, the worst first and then the one reported last', () => {
    const bugs = [bug(1), bug(2, { severity: 'critical' }), bug(10), bug(3, { status: 'verified' }), bug(4, { status: 'fixed', severity: 'low' })];
    expect(groupBugs(bugs).map(({ status, bugs }) => [status, bugs.map((b) => b.id)])).toEqual([
      ['open', ['bug_devlog-2', 'bug_devlog-10', 'bug_devlog-1']],
      ['fixed', ['bug_devlog-4']],
      ['verified', ['bug_devlog-3']],
    ]);
  });

  it('finds them by severity, or by words in them, their task and their fix', () => {
    const bugs = [bug(1, { severity: 'high', task: 'DEV-004' }), bug(2, { changelog: [{ id: 'bug_devlog-2_c1', date: null, by: 'you', text: 'Typos are fixed', commits: ['a1b2c3d'] }] })];
    expect(filterBugs(bugs, { ...NO_BUG_FILTER, severity: 'high' }).map((b) => b.id)).toEqual(['bug_devlog-1']);
    expect(filterBugs(bugs, { ...NO_BUG_FILTER, search: 'dev-004' }).map((b) => b.id)).toEqual(['bug_devlog-1']);
    expect(filterBugs(bugs, { ...NO_BUG_FILTER, search: 'a1b2c3d typos' }).map((b) => b.id)).toEqual(['bug_devlog-2']);
  });

  it('filters by a tag, and finds a tag by its words', () => {
    const bugs = [bug(1, { tags: ['safari', 'checkout'] }), bug(2, { tags: ['checkout'] }), bug(3)];
    expect(tagsIn(bugs)).toEqual(['checkout', 'safari']);
    expect(filterBugs(bugs, { ...NO_BUG_FILTER, tag: 'checkout' }).map((b) => b.id)).toEqual(['bug_devlog-1', 'bug_devlog-2']);
    expect(filterBugs(bugs, { ...NO_BUG_FILTER, tag: 'checkout', search: 'safari' }).map((b) => b.id)).toEqual(['bug_devlog-1']);
  });

  it('adds a tag for each part between commas, in lowercase and each once', () => {
    expect(addTags(['safari'], ' iOS, Safari,, Dark mode ')).toEqual(['safari', 'ios', 'dark mode']);
  });

  it('counts a bug as broken until its fix is in', () => {
    expect((['open', 'in-progress', 'fixed', 'verified', 'wont-fix'] as const).map((status) => isBroken(bug(1, { status })))).toEqual([true, true, false, false, false]);
  });
});

const question = (number: number, fields: Partial<Question> = {}): Question => ({
  id: `DEV-001_q${number}`, date: '2026-12-19', by: 'claude-code', text: `Question ${number}?`, options: ['Yes', 'No'], recommended: 1, answer: null, ...fields,
});

describe('questions', () => {
  const answered = question(1, { answer: { choice: 2, text: '', date: '2026-12-19', by: 'you' } });

  it('starts at the one a link opened or the first that waits, and an answer goes on to the next, coming round for one skipped', () => {
    const questions = [answered, question(2), question(3)];
    expect([startAt(questions, null), startAt([answered], null), startAt(questions, 'DEV-001_q3'), startAt(questions, 'DEV-001_q9')]).toEqual([1, 0, 2, 1]);
    expect([nextWaiting(questions, 1), nextWaiting(questions, 2), nextWaiting([answered], 0)]).toEqual([2, 1, 0]);
    expect([waitingLabel(1), waitingLabel(2)]).toEqual(['1 question waits for you', '2 questions wait for you']);
  });

  it('names the option chosen, and none for one that is not there', () => {
    expect(chosenOption(answered)).toBe('No');
    expect(chosenOption(question(2, { answer: { choice: 3, text: 'Neither', date: null, by: 'you' } }))).toBeNull();
  });

  it('says who answered, also when an agent passed it on', () => {
    expect(answeredBy({ choice: null, text: 'Yes', date: '2026-12-19', by: 'you' })).toBe('You, Dec 19');
    expect(answeredBy({ choice: null, text: 'Yes', date: null, by: 'claude-code' })).toBe('You, via Claude Code');
  });

  it('shows an answer at once as the developer’s, and taking it back leaves the question open', () => {
    const [shown] = withAnswer([question(1)], 'DEV-001_q1', { choice: 1, text: 'Sure' });
    expect(shown.answer).toMatchObject({ choice: 1, text: 'Sure', by: 'you' });
    expect(withAnswer([answered], 'DEV-001_q1', null)[0].answer).toBeNull();
  });
});

const release = (number: number, fields: Partial<Release> = {}): Release => ({
  id: `rel_devlog-${number}`, milestone: 'ms_devlog-1', title: `Release ${number}`, version: null, status: 'planned', start: null, end: null, live: null, notes: '', created: '2026-12-01', updated: null, revision: '', ...fields,
});

const milestone = (releases: Release[], fields: Partial<Milestone> = {}): Milestone => ({
  id: 'ms_devlog-1', title: 'Launch', goal: '', journal: [], created: '2026-12-01', updated: null, revision: '', releases, ...fields,
});

describe('milestones', () => {
  it('is ahead until a release starts, under way while any has, and reached once every one is live', () => {
    expect(milestoneState(milestone([]))).toBe('ahead');
    expect(milestoneState(milestone([release(1), release(2)]))).toBe('ahead');
    expect(milestoneState(milestone([release(1, { status: 'live' }), release(2)]))).toBe('under-way');
    expect(milestoneState(milestone([release(1, { status: 'live' }), release(2, { status: 'live' })]))).toBe('reached');
  });

  it('spans from the first start to the last end, and says a window in words', () => {
    const releases = [release(1, { start: '2026-12-08', end: '2026-12-20' }), release(2, { start: '2026-12-01' }), release(3, { end: '2027-01-15' })];
    expect(spanOf(releases)).toEqual({ start: '2026-12-01', end: '2027-01-15' });
    expect(spanOf([release(1)])).toEqual({ start: null, end: null });
    expect(formatWindow(null, null)).toBeNull();
    expect(formatWindow('2026-12-01', null)).toMatch(/^From Dec 1/);
    expect(formatWindow(null, '2026-12-14')).toMatch(/^Until Dec 14/);
  });

  it('tells where a release stands against its window', () => {
    const now = '2026-12-10';
    expect(releaseTiming(release(1), now)).toBeNull();
    expect(releaseTiming(release(1, { status: 'live' }), now)).toEqual({ text: 'Live', tone: 'live' });
    expect(releaseTiming(release(1, { status: 'in-progress', end: '2026-12-07' }), now)).toEqual({ text: '3 days late', tone: 'late' });
    expect(releaseTiming(release(1, { start: '2026-12-11' }), now)).toEqual({ text: 'Starts in 1 day', tone: 'on-time' });
    expect(releaseTiming(release(1, { start: '2026-12-10' }), now)).toEqual({ text: 'Starts today', tone: 'on-time' });
    expect(releaseTiming(release(1, { start: '2026-12-08' }), now)?.tone).toBe('late');
    expect(releaseTiming(release(1, { status: 'in-progress', end: '2026-12-10' }), now)).toEqual({ text: 'Due today', tone: 'on-time' });
    expect(releaseTiming(release(1, { status: 'in-progress', start: '2026-12-01', end: '2026-12-14' }), now)).toEqual({ text: '4 days left', tone: 'on-time' });
  });

  it('drafts the notes from the changelog of finished work, or its title, and nothing while none is finished', () => {
    const tasks = [
      task('A', { release: 'rel_devlog-1', status: 'done', changelog: [{ id: 'A_c1', date: null, by: 'you', text: 'Milestones on a road', commits: [] }] }),
      task('B', { release: 'rel_devlog-1', status: 'done', title: 'Release notes' }),
      task('C', { release: 'rel_devlog-1' }),
      task('D', { status: 'done' }),
    ];
    const bugs = [bug(1, { release: 'rel_devlog-1', status: 'fixed', title: 'The road breaks on a phone' }), bug(2, { release: 'rel_devlog-1' })];
    const work = workIn('rel_devlog-1', tasks, bugs);
    expect(work.tasks.map((t) => t.id)).toEqual(['A', 'B', 'C']);
    expect(draftNotes(work)).toBe('## What’s new\n\n- Milestones on a road\n- Release notes\n\n## Fixed\n\n- The road breaks on a phone');
    expect(draftNotes(workIn('rel_devlog-1', [task('C', { release: 'rel_devlog-1' })], []))).toBe('');
  });

  it('finds a release with its milestone', () => {
    const milestones = [milestone([release(1)]), milestone([release(2)], { id: 'ms_devlog-2' })];
    expect(findRelease(milestones, 'rel_devlog-2')?.milestone.id).toBe('ms_devlog-2');
    expect(findRelease(milestones, null)).toBeNull();
  });

  it('offers the days written within its span, up to today or the day it was reached, newest first', () => {
    const written = ['2026-11-30', '2026-12-02', '2026-12-05', '2026-12-09', '2026-12-12'];
    const underWay = milestone([release(1, { start: '2026-12-01', status: 'in-progress' })], { journal: ['2026-12-05'] });
    expect(suggestedDays(underWay, written, '2026-12-10')).toEqual(['2026-12-09', '2026-12-02']);
    const reached = milestone([release(1, { start: '2026-12-01', status: 'live', live: '2026-12-06T15:00:00' })]);
    expect(suggestedDays(reached, written, '2026-12-20')).toEqual(['2026-12-05', '2026-12-02']);
    expect(suggestedDays(milestone([release(1)]), written)).toEqual([]);
  });

  it('cuts a goal to its first paragraph, without Markdown', () => {
    expect(goalExcerpt('## Ship it\n\nlater')).toBe('Ship it');
    expect(goalExcerpt('A **road** to [the goal](https://x.dev),\n- `on time`\n\nMore')).toBe('A road to the goal, on time');
    expect(goalExcerpt('')).toBe('');
  });
});
