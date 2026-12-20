import { describe, expect, it } from 'vitest';
import { inPlannedOrder, parseMilestones, renderMilestones, type Milestone, type Release } from './milestonesText';

const FILE = 'milestones.md';

const milestone = (fields: Partial<Milestone> = {}): Milestone => ({
  id: 'ms_devlog-1',
  title: 'Self-serve checkout',
  goal: 'A shop owner goes live without us.',
  journal: [],
  created: '2026-12-01',
  updated: null,
  extra: {},
  ...fields,
});

const release = (fields: Partial<Release> = {}): Release => ({
  id: 'rel_devlog-1',
  milestone: 'ms_devlog-1',
  title: 'Cart',
  version: null,
  status: 'planned',
  start: null,
  end: null,
  live: null,
  notes: '',
  created: '2026-12-01',
  updated: null,
  extra: {},
  ...fields,
});

describe('milestones.md', () => {
  it('reads as the documented format: each milestone with its goal, then its releases with their notes', () => {
    const cart = release({ version: 'v2.3.0', status: 'live', start: '2026-12-01', end: '2026-12-14', live: '2026-12-14T16:00:00.000Z', notes: '- Carts survive a restart' });
    const payments = release({ id: 'rel_devlog-2', title: 'Payments', status: 'in-progress', start: '2026-12-15' });
    expect(renderMilestones('devlog', { next: 2, nextRelease: 3, milestones: [milestone({ journal: ['2026-12-04'] })], releases: [payments, cart] })).toBe(`---
project: devlog
next: 2
next_release: 3
---

# Milestones

---
id: ms_devlog-1
title: Self-serve checkout
journal: [2026-12-04]
created: 2026-12-01
---

# Self-serve checkout

## Goal

A shop owner goes live without us.

---
id: rel_devlog-1
milestone: ms_devlog-1
title: Cart
version: v2.3.0
status: live
start: 2026-12-01
end: 2026-12-14
live: 2026-12-14T16:00:00.000Z
created: 2026-12-01
---

# Cart

## Release Notes

- Carts survive a restart

---
id: rel_devlog-2
milestone: ms_devlog-1
title: Payments
status: in-progress
start: 2026-12-15
created: 2026-12-01
---

# Payments
`);
  });

  it('reads back what it writes, with fields it does not know and a release whose milestone was taken out by hand', () => {
    const file = {
      next: 3,
      nextRelease: 4,
      milestones: [milestone({ extra: { owner: 'ahmad' }, updated: '2026-12-02T10:00:00.000Z' }), milestone({ id: 'ms_devlog-2', title: 'Onboarding', goal: '' })],
      releases: [release({ notes: '## Fixed\n\n- The export has rows' }), release({ id: 'rel_devlog-3', milestone: 'ms_devlog-9', version: '2.40' })],
    };
    expect(parseMilestones(renderMilestones('devlog', file), FILE)).toEqual(file);
  });

  it('gives a milestone or a release added by hand the next number, and reads its days as one or a list', () => {
    const typed = '# Milestones\n\n---\nid: ms_devlog-4\njournal: 2026-12-09\n---\n\n---\nid: rel_devlog-7\nmilestone: ms_devlog-4\n---\n';
    const { next, nextRelease, milestones, releases } = parseMilestones(typed, FILE);
    expect([next, nextRelease]).toEqual([5, 8]);
    expect(milestones[0]).toMatchObject({ title: 'ms_devlog-4', journal: ['2026-12-09'], goal: '' });
    expect(releases[0]).toMatchObject({ status: 'planned', version: null, notes: '' });
  });

  it('says which release has a status it does not know', () => {
    expect(() => parseMilestones('---\nid: rel_devlog-1\nstatus: shipped\n---\n', FILE)).toThrow('rel_devlog-1 has the status "shipped"');
  });

  it('orders releases by their window, those without one last', () => {
    const releases = [release({ id: 'rel_devlog-1' }), release({ id: 'rel_devlog-2', start: '2026-12-15' }), release({ id: 'rel_devlog-3', start: '2026-12-01', end: '2026-12-20' }), release({ id: 'rel_devlog-4', start: '2026-12-01', end: '2026-12-10' })];
    expect(inPlannedOrder(releases).map((r) => r.id)).toEqual(['rel_devlog-4', 'rel_devlog-3', 'rel_devlog-2', 'rel_devlog-1']);
  });
});
