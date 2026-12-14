import { useEffect, useState } from 'react';

/** Keeps the last value for `ms` after it becomes null, so what is sliding or fading out still has its content. */
export function useLinger<T>(value: T | null, ms: number): T | null {
  const [kept, setKept] = useState(value);
  if (value !== null && value !== kept) setKept(value);

  useEffect(() => {
    if (value !== null) return;
    const timer = setTimeout(() => setKept(null), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);

  return value ?? kept;
}
