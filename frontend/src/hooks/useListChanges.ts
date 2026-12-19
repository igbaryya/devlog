import { useState } from 'react';
import { notifyError } from '@/lib/notice';

type Guess<T> = { basedOn: T[] | null; items: T[] };

/**
 * A list from the backend, and the way it changes: a change shows at once and is then replaced by what the backend stored; if it
 * fails, the list goes back and a notice says why. `run` answers whether it worked.
 */
export function useListChanges<T>(data: T[] | null, refetch: () => void) {
  const [guess, setGuess] = useState<Guess<T> | null>(null);
  const items = guess && guess.basedOn === data ? guess.items : data ?? [];

  const run = async (request: () => Promise<unknown>, expected?: T[]): Promise<boolean> => {
    if (expected) setGuess({ basedOn: data, items: expected });
    try {
      await request();
      return true;
    } catch (err) {
      setGuess(null);
      notifyError(err);
      return false;
    } finally {
      refetch();
    }
  };

  return { items, run };
}
