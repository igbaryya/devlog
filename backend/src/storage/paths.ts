/** Where each thing lives, relative to the data folder. */

export const PROJECTS_DIR = 'projects';
export const TRASH_DIR = 'trash';

export const projectDir = (slug: string) => `${PROJECTS_DIR}/${slug}`;
export const projectFile = (slug: string) => `${projectDir(slug)}/project.md`;
export const journalDir = (slug: string) => `${projectDir(slug)}/journal`;
export const journalFile = (slug: string, date: string) => `${journalDir(slug)}/${date}.md`;
export const checkInDir = (slug: string) => `${projectDir(slug)}/check-ins`;
export const checkInFile = (slug: string, date: string) => `${checkInDir(slug)}/${date}.md`;
export const tasksFile = (slug: string) => `${projectDir(slug)}/tasks/tasks.md`;
export const historyFile = (slug: string) => `${projectDir(slug)}/tasks/history.md`;
export const bugsFile = (slug: string) => `${projectDir(slug)}/bugs/bugs.md`;
export const bugHistoryFile = (slug: string) => `${projectDir(slug)}/bugs/history.md`;
export const milestonesFile = (slug: string) => `${projectDir(slug)}/milestones/milestones.md`;
export const milestoneHistoryFile = (slug: string) => `${projectDir(slug)}/milestones/history.md`;
