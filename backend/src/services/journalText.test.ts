import { describe, expect, it } from 'vitest';
import { excerpt, mergeEdits, openingSentence, overviewText, passages, placedPassages, replaceSections } from './journalText';

const ENTRY = '## Overview\n\nA calm day.\n\n## What Happened\n\n- Built the board\n- Fixed the search\n\n## Next Steps\n\nPolish.';

describe('passages', () => {
  it('splits paragraphs and list items, and keeps a code block or a nested list in one piece', () => {
    const content = '## A\nFirst\nstill first\n\n- one\n  - nested\n- two\n\n```\ncode\n\n# not a heading\n```';
    expect(passages(content)).toEqual(['First\nstill first', '- one\n  - nested', '- two', '```\ncode\n\n# not a heading\n```']);
  });
});

describe('placedPassages', () => {
  it('says which section each passage is in, and keeps smaller headings as passages', () => {
    expect(placedPassages('Before.\n\n## Overview\n\nA calm day.\n\n### PayPal\n\n- Built it')).toEqual([
      { section: null, text: 'Before.' },
      { section: 'Overview', text: 'A calm day.' },
      { section: 'Overview', text: '### PayPal' },
      { section: 'Overview', text: '- Built it' },
    ]);
  });
});

describe('replaceSections', () => {
  it('changes only the sections given and leaves the developer\'s own sections alone', () => {
    const content = `${ENTRY}\n\n## Gratitude\n\nGood coffee.`;
    expect(replaceSections(content, { overview: 'A better day.' })).toBe(content.replace('A calm day.', 'A better day.'));
  });

  it('puts a missing section where it belongs', () => {
    expect(replaceSections(ENTRY, { challenges: 'The search was slow.' })).toBe(
      ENTRY.replace('## Next Steps', '## Challenges\n\nThe search was slow.\n\n## Next Steps')
    );
  });
});

describe('mergeEdits', () => {
  const merge = (mine: string, theirs: string) => mergeEdits(ENTRY, mine, theirs);

  it('keeps both sides when they touched different parts', () => {
    const mine = ENTRY.replace('A calm day.', 'A calm, rainy day.');
    const theirs = ENTRY.replace('- Fixed the search', '- Fixed the search\n- Wrote the tests');
    expect(merge(mine, theirs)).toBe(
      ENTRY.replace('A calm day.', 'A calm, rainy day.').replace('- Fixed the search', '- Fixed the search\n- Wrote the tests')
    );
  });

  it('takes their rewording of a passage I left alone', () => {
    expect(merge(ENTRY, ENTRY.replace('Polish.', 'Ship it.'))).toBe(ENTRY.replace('Polish.', 'Ship it.'));
  });

  it('keeps both versions when both reworded the same passage', () => {
    const merged = merge(ENTRY.replace('Polish.', 'Polish the board.'), ENTRY.replace('Polish.', 'Ship it.'));
    expect(passages(merged)).toEqual(expect.arrayContaining(['Polish the board.', 'Ship it.']));
  });

  it('does not bring back what I deleted', () => {
    const mine = ENTRY.replace('- Fixed the search\n', '');
    expect(merge(mine, ENTRY.replace('A calm day.', 'A busy day.'))).not.toContain('Fixed the search');
  });

  it('never joins two paragraphs into one', () => {
    const base = '## Notes\nmine';
    expect(passages(mergeEdits(base, base, '## Notes\ntheirs\n\nmine'))).toEqual(['theirs', 'mine']);
  });
});

describe('excerpt', () => {
  it('is the first passage without its Markdown', () => {
    expect(excerpt('## Overview\n\nMade the **board** [fast](http://x.y).\n\nMore.')).toBe('Made the board fast.');
  });
});

describe('overviewText', () => {
  it('is the whole Overview as Markdown, or the opening words of an entry without one', () => {
    expect(overviewText('## Overview\n\nMade the **board**.\n\nMore.\n\n## Notes\n\nOther.')).toBe('Made the **board**.\n\nMore.');
    expect(overviewText('## Notes\n\nMade the **board**.')).toBe('Made the board.');
    expect(overviewText('## Overview\n\n## Notes')).toBe('');
  });
});

describe('openingSentence', () => {
  it.each([
    ['I drew the **new** board and made it fast. Then I rested.', 'I drew the new board and made it fast.'],
    ['A wide day. The board got its columns in the morning. Then I rested.', 'A wide day. The board got its columns in the morning.'],
    ['Version 1.2 of the board went live before noon. Then I rested.', 'Version 1.2 of the board went live before noon.'],
    ['A calm day.', 'A calm day.'],
  ])('sums up "%s"', (overview, sentence) => {
    expect(openingSentence(`## Overview\n\n${overview}\n\n## Next Steps\n\nPolish.`)).toBe(sentence);
  });
});
