import { useState, useEffect } from 'react';

export interface UseApiResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Fetches when `key` changes or on `refetch()`. The previous data stays visible while a refetch is
 * in flight, so a page can show "refreshing" over the last good result instead of blanking it.
 */
export function useApi<T>(fetcher: () => Promise<T>, key = ''): UseApiResult<T> {
  const [nonce, setNonce] = useState(0);
  const requestId = `${key}#${nonce}`;
  const [result, setResult] = useState<{ id: string; data: T | null; error: string | null }>({
    id: '',
    data: null,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    fetcher().then(
      (data) => {
        if (!cancelled) setResult({ id: requestId, data, error: null });
      },
      (err: unknown) => {
        const message = err instanceof Error ? err.message : String(err);
        if (!cancelled) setResult((prev) => ({ id: requestId, data: prev.data, error: message }));
      }
    );
    return () => {
      cancelled = true;
    };
    // `key` identifies the request; the fetcher closure is recreated on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId]);

  return {
    data: result.data,
    error: result.error,
    loading: result.id !== requestId,
    refetch: () => setNonce((n) => n + 1),
  };
}
