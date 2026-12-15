const COMMIT = /^(?:(?:([\w.-]+)\/)?([\w.-]+)@)?([0-9a-f]+)$/;
const SHORT_HASH = 7;

/** `commit` is as it was logged, `hash` as it is shown. It has a `url` when its repository is known to be on GitHub. */
export type Commit = { commit: string; repo: string | null; hash: string; url: string | null };
/** Null for the commits that don't say where they are. */
export type RepoCommits = { repo: string | null; commits: Commit[] };

export function describeCommit(commit: string): Commit {
  const [, owner, repo = null, hash = commit] = commit.match(COMMIT) ?? [];
  return { commit, repo, hash: hash.slice(0, SHORT_HASH), url: owner ? `https://github.com/${owner}/${repo}/commit/${hash}` : null };
}

/** Commits under the repository they are in, both in the order they were logged. */
export function byRepo(commits: string[]): RepoCommits[] {
  const described = commits.map(describeCommit);
  const repos = [...new Set(described.map(({ repo }) => repo))];
  return repos.map((repo) => ({ repo, commits: described.filter((commit) => commit.repo === repo) }));
}

/** Commits as they are typed: apart by spaces, commas or both. */
export const parseCommits = (text: string): string[] => text.split(/[\s,]+/).filter(Boolean);
