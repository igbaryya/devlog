import { useEffect, useState } from 'react';

const startOfHour = () => new Date().setMinutes(0, 0, 0);
const startOfMinute = () => new Date().setSeconds(0, 0);

/** Looks every second, but changes, and so renders, only when a new step begins. */
function useStep(start: () => number): number {
  const [at, setAt] = useState(start);

  useEffect(() => {
    const timer = setInterval(() => setAt(start()), 1000);
    return () => clearInterval(timer);
  }, [start]);

  return at;
}

/** Changes when a new hour begins. Put it in a useApi key for what depends on the time of day, so a page left open stays right. */
export const useHour = () => useStep(startOfHour);

/** Changes when the clock moves on a minute. */
export const useMinute = () => useStep(startOfMinute);
