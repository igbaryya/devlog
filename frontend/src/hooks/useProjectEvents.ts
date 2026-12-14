import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

/** Counts changes to files on disk, for one project and for all of them. */
export function useProjectEvents(slug: string | undefined) {
  const [versions, setVersions] = useState<Record<string, number>>({});

  useEffect(() => {
    const bump = (key: string) => setVersions((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1, all: (prev.all ?? 0) + 1 }));
    const source = new EventSource(api.eventsUrl);
    let dropped = false;

    source.addEventListener('project', (event: MessageEvent<string>) => bump((JSON.parse(event.data) as { slug: string }).slug));
    source.addEventListener('error', () => {
      dropped = true;
    });
    // What changed while the connection was down went unheard, so read everything again.
    source.addEventListener('open', () => {
      if (dropped) bump('reconnected');
      dropped = false;
    });
    return () => source.close();
  }, []);

  const reconnected = versions.reconnected ?? 0;
  return { project: (slug ? versions[slug] ?? 0 : 0) + reconnected, all: versions.all ?? 0 };
}
