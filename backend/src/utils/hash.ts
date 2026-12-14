import { createHash } from 'crypto';

/** A short content fingerprint: enough to tell two versions of a text apart, short enough to live in frontmatter. */
export const fingerprint = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 10);
