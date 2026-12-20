import { useOutletContext } from 'react-router-dom';
import type { UseApiResult } from '@/hooks/useApi';
import type { Need, Project } from '@/lib/api';

export type ProjectContext = {
  project: Project;
  projects: Project[];
  /** Goes up each time this project's files change, whoever changed them. Put it in a useApi key to stay current. */
  version: number;
  refetchProjects: () => void;
  openSearch: () => void;
  /** What waits for the developer, for the notifications on every page's bar. Read here, so it stays put while the pages change. */
  needsYou: UseApiResult<Need[]>;
};

/** The project in the address bar, provided by Layout to the pages inside it. */
export const useProject = () => useOutletContext<ProjectContext>();
