import { describe, expect, it } from 'vitest';
import { parseBugs, renderBugs, type Bug } from './bugsText';

const FILE = 'bugs.md';

const bug = (fields: Partial<Bug> = {}): Bug => ({
  id: 'bug_devlog-1',
  title: 'Search finds nothing for typos',
  description: 'Type "kindel": nothing is found.',
  status: 'fixed',
  severity: 'high',
  task: 'DEV-004',
  release: null,
  tags: [],
  created: '2026-12-19',
  updated: null,
  resolved: null,
  questions: [],
  nextQuestion: 1,
  changelog: [],
  nextChange: 1,
  extra: {},
  ...fields,
});

describe('bugs.md', () => {
  it('reads as the documented format', () => {
    const changelog = [{ id: 'bug_devlog-1_c1', date: '2026-12-19', by: 'claude-code', text: 'Typos are corrected', commits: ['acme/web@a1b2c3d'] }];
    const questions = [{ id: 'bug_devlog-1_q1', date: '2026-12-19', by: 'claude-code', text: 'Correct typos in IDs too?', options: ['Yes', 'No: an ID is exact'], recommended: 2, answer: null }];
    expect(renderBugs('devlog', { next: 2, bugs: [bug({ tags: ['checkout', 'dark mode'], questions, nextQuestion: 2, changelog, nextChange: 2 })] })).toBe(`---
project: devlog
next: 2
---

# Bugs

---
id: bug_devlog-1
title: Search finds nothing for typos
status: fixed
severity: high
task: DEV-004
tags: [checkout, dark mode]
created: 2026-12-19
next_question: 2
next_change: 2
---

# Search finds nothing for typos

## Description

Type "kindel": nothing is found.

## Questions

- bug_devlog-1_q1 | 2026-12-19 | claude-code | Correct typos in IDs too?
  1. Yes
  2. No: an ID is exact (recommended)

## Changelog

- bug_devlog-1_c1 | 2026-12-19 | claude-code | acme/web@a1b2c3d | Typos are corrected
`);
  });

  it('reads back what it writes, with fields it does not know', () => {
    const written = bug({ extra: { found_in: 'v1.2' }, updated: '2026-12-19T10:00:00.000Z' });
    expect(parseBugs(renderBugs('devlog', { next: 5, bugs: [written, bug({ id: 'bug_devlog-2', task: null })] }), FILE)).toEqual({ next: 5, bugs: [written, bug({ id: 'bug_devlog-2', task: null })] });
  });

  it('gives a changelog line typed by hand the next ID, and a bug added by hand the next number', () => {
    const typed = `# Bugs\n\n---\nid: bug_my-app-7\ntitle: Crash\n---\n\n## Changelog\n\n- Fixed by hand\n`;
    const { next, bugs } = parseBugs(typed, FILE);
    expect(next).toBe(8);
    expect(bugs[0]).toMatchObject({ id: 'bug_my-app-7', status: 'open', severity: 'medium', changelog: [{ id: 'bug_my-app-7_c1', by: 'you', date: null, text: 'Fixed by hand' }] });
  });

  it('reads tags typed by hand as one word or a list, in lowercase and each once', () => {
    const typed = '---\nid: bug_devlog-1\ntags: Safari\n---\n\n---\nid: bug_devlog-2\ntags: [iOS, ios, Checkout]\n---\n\n---\nid: bug_devlog-3\n---\n';
    expect(parseBugs(typed, FILE).bugs.map((b) => b.tags)).toEqual([['safari'], ['ios', 'checkout'], []]);
  });

  it('says which bug has a status it does not know', () => {
    expect(() => parseBugs('---\nid: bug_devlog-1\nstatus: closed\n---\n', FILE)).toThrow('bug_devlog-1 has the status "closed"');
  });
});
