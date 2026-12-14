import { useEffect, useState } from 'react';

const currentHour = () => new Date().setMinutes(0, 0, 0);

/** Changes when a new hour begins. Put it in a useApi key for what depends on the time of day, so a page left open stays right. */
export function useHour(): number {
  const [hour, setHour] = useState(currentHour);

  useEffect(() => {
    const timer = setInterval(() => setHour(currentHour()), 60_000);
    return () => clearInterval(timer);
  }, []);

  return hour;
}
