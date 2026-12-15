import { useEffect, type RefObject } from 'react';
import { useLocation } from 'react-router-dom';
import { findPassage } from '@/lib/search';

/** What a search result hands to the page it opens: the passage to show. */
export type FoundState = { passage: string };

const BLOCKS = 'p, li, h3, h4, h5, h6, td, pre';
const marked = { backgroundColor: 'var(--color-mark)', borderRadius: '4px' };
const MARK = [marked, { ...marked, offset: 0.5 }, { ...marked, backgroundColor: 'transparent' }];

/** The passage a search result opened this page for, if one did. */
export function useSearchedPassage(): string | null {
  return (useLocation().state as Partial<FoundState> | null)?.passage ?? null;
}

/** When the page was opened from a search, scrolls to the passage that was found and marks it for a moment. */
export function useFoundPassage(container: RefObject<HTMLElement | null>) {
  const { key } = useLocation();
  const passage = useSearchedPassage();

  useEffect(() => {
    if (!passage || !container.current) return;
    const blocks = [...container.current.querySelectorAll<HTMLElement>(BLOCKS)];
    const block = blocks[findPassage(blocks.map((element) => element.textContent ?? ''), passage)];
    block?.scrollIntoView({ block: 'center' });
    block?.animate(MARK, { duration: 3200, easing: 'ease-out' });
    // `key` is new each time a page is opened, also when it is the same one again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
