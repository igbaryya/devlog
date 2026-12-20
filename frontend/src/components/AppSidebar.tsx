import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Bug, GitCommitHorizontal, Home, ListTodo, Milestone, Settings } from 'lucide-react';
import {
  Button,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from 'glisse';
import { Logo } from '@/components/Logo';
import { Modal } from '@/components/Modal';
import { ProjectForm } from '@/components/ProjectForm';
import { ProjectList } from '@/components/ProjectList';
import { ProjectSwitcher } from '@/components/ProjectSwitcher';
import { WaitingQuestions } from '@/components/QuestionList';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { useApi } from '@/hooks/useApi';
import { api, type Project, type Question } from '@/lib/api';
import { isBroken } from '@/lib/bugs';
import { waitingQuestions } from '@/lib/questions';

const NAV = [
  { section: '', label: 'Overview', icon: Home },
  { section: 'journal', label: 'Journal', icon: BookOpen },
  { section: 'tasks', label: 'Tasks', icon: ListTodo },
  { section: 'bugs', label: 'Bugs', icon: Bug },
  { section: 'milestones', label: 'Milestones', icon: Milestone },
  { section: 'changelog', label: 'Changelog', icon: GitCommitHorizontal },
];

type Props = { project: Project; projects: Project[]; version: number; onProjectCreated: () => void };

/**
 * The glass down the left: the open project's pages, then every project. Folds to a rail of icons, or away on a phone.
 * On the rail the logo stays where it is and is the way back (.logo-mark in index.css), and the project's tile takes the
 * place of its name.
 */
export function AppSidebar({ project, projects, version, onProjectCreated }: Props) {
  const { open, isMobile } = useSidebar();
  const labelled = open || isMobile;
  const section = useLocation().pathname.split('/')[2] ?? '';
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  const created = ({ slug }: Project) => {
    setCreating(false);
    onProjectCreated();
    navigate(`/${slug}`);
  };

  return (
    <>
      <Sidebar collapsible="icon" value={section} aria-label="DevLog">
        <SidebarHeader>
          <div className="flex h-8 items-center justify-between">
            <Link to={`/${project.slug}`} inert={!labelled} className="rounded-lg px-[5px]"><Logo folded={!labelled} /></Link>
            <SidebarTrigger title={labelled ? 'Fold the sidebar' : 'Open the sidebar'} />
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <div className={`flex-none transition-[height] duration-300 ease-settle ${labelled ? 'h-6' : 'h-12 pl-[3px]'}`}>
              {labelled
                ? <SidebarGroupLabel className="animate-fade"><span>{project.name}</span></SidebarGroupLabel>
                : <ProjectSwitcher current={project} projects={projects} onNew={() => setCreating(true)} />}
            </div>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV.map(({ section: to, label, icon: Icon }) => (
                  <SidebarMenuItem key={label}>
                    <SidebarMenuButton value={to} tooltip={label} render={<Link to={`/${project.slug}${to && `/${to}`}`} />}>
                      <Icon strokeWidth={1.75} />
                      <span>{label}</span>
                    </SidebarMenuButton>
                    {to === 'tasks' && <TasksBadge key={project.slug} slug={project.slug} version={version} />}
                    {to === 'bugs' && <BugsBadge key={project.slug} slug={project.slug} version={version} />}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {labelled && <ProjectList current={project} projects={projects} onNew={() => setCreating(true)} />}
        </SidebarContent>
        <SidebarFooter>
          <div className="flex items-center">
            {labelled && <ThemeSwitcher />}
            <div className={`ml-auto flex ${labelled ? '' : 'mr-px'}`}><SettingsButton slug={project.slug} open={section === 'settings'} /></div>
          </div>
        </SidebarFooter>
      </Sidebar>
      {/* Beside the sidebar, not in it: glass inside glass can't frost the page behind. */}
      <Modal open={creating} title="New project" onClose={() => setCreating(false)}>
        <ProjectForm onSaved={created} onCancel={() => setCreating(false)} />
      </Modal>
    </>
  );
}

/** Glass like the switch at the top of the sidebar, and in line with it. On a phone, the sidebar makes way for the page. */
function SettingsButton({ slug, open }: { slug: string; open: boolean }) {
  const navigate = useNavigate();
  const { setOpenMobile } = useSidebar();

  const openSettings = () => {
    setOpenMobile(false);
    navigate(`/${slug}/settings`);
  };

  return (
    <Button
      size="md"
      icon={<Settings />}
      aria-label="Settings"
      aria-current={open ? 'page' : undefined}
      title="Settings"
      tint={open ? 'var(--color-primary)' : undefined}
      onClick={openSettings}
    />
  );
}

/** How many tasks are started or stuck, which moves while an agent works, and the questions on tasks that wait for the developer. */
function TasksBadge({ slug, version }: { slug: string; version: number }) {
  const { data: overview } = useApi(() => api.projects.overview(slug), `active:${version}`);
  const { data: tasks } = useApi(() => api.tasks.list(slug), `asked:${version}`);
  return <NavBadge count={overview?.active.length ?? 0} title="In progress, in review or blocked" questions={tasks?.flatMap((task) => task.questions) ?? []} />;
}

/** How many bugs are still broken: reported, or being fixed; and the questions on bugs that wait for the developer. */
function BugsBadge({ slug, version }: { slug: string; version: number }) {
  const { data } = useApi(() => api.bugs.list(slug), `broken:${version}`);
  return <NavBadge count={data?.filter(isBroken).length ?? 0} title="Open or being fixed" questions={data?.flatMap((bug) => bug.questions) ?? []} />;
}

/** The count beside a page in the sidebar, with the questions there that wait for an answer before it. Nothing while both are none. */
function NavBadge({ count, title, questions }: { count: number; title: string; questions: Question[] }) {
  if (!count && !waitingQuestions(questions).length) return null;
  return (
    <SidebarMenuBadge className="gap-2">
      <WaitingQuestions questions={questions} />
      {count > 0 && <span title={title}>{count}</span>}
    </SidebarMenuBadge>
  );
}
