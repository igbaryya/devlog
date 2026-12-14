import { useOutletContext } from 'react-router-dom';
import type { Project } from '@/lib/api';

export type ProjectContext = {
  project: Project;
  projects: Project[];
  /** Goes up each time this project's files change, whoever changed them. Put it in a useApi key to stay current. */
  version: number;
  refetchProjects: () => void;
  openSearch: () => void;
};

/** The project in the address bar, provided by Layout to the pages inside it. */
export const useProject = () => useOutletContext<ProjectContext>();
