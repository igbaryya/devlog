const COMMIT = /^(?:(?:([\w.-]+)\/)?([\w.-]+)@)?([0-9a-f]+)$/;
const SHORT_HASH = 7;

/** A commit as it is shown, and where it opens when its repository is known to be on GitHub. */
export function describeCommit(commit: string): { label: string; url: string | null } {
  const [, owner, repo, hash = commit] = commit.match(COMMIT) ?? [];
  const short = hash.slice(0, SHORT_HASH);
  return { label: repo ? `${repo}@${short}` : short, url: owner ? `https://github.com/${owner}/${repo}/commit/${hash}` : null };
}

/** Commits as they are typed: apart by spaces, commas or both. */
export const parseCommits = (text: string): string[] => text.split(/[\s,]+/).filter(Boolean);
