import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { api, type SearchKind, type SearchResults } from '@/lib/api';

/** Long enough to skip most letters of a word being typed, short enough not to be noticed. */
const SETTLE_MS = 120;

/** Searches as the query is typed. The last results stay until the next ones arrive. */
export function useSearch(slug: string, query: string, kind: SearchKind | undefined, version: number) {
  const wanted = query.trim();
  const [settled, setSettled] = useState(wanted);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(wanted), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [wanted]);

  const { data, error, loading } = useApi<SearchResults | null>(
    () => (settled ? api.search(slug, settled, kind) : Promise.resolve(null)),
    `${settled}:${kind}:${version}`
  );
  return { results: wanted ? data : null, error, loading: loading || settled !== wanted };
}
