import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, GitCommitHorizontal, Home, ListTodo, Settings } from 'lucide-react';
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
import { ProjectList } from '@/components/ProjectList';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { useApi } from '@/hooks/useApi';
import { api, type Project } from '@/lib/api';

const NAV = [
  { section: '', label: 'Overview', icon: Home },
  { section: 'journal', label: 'Journal', icon: BookOpen },
  { section: 'tasks', label: 'Tasks', icon: ListTodo },
  { section: 'changelog', label: 'Changelog', icon: GitCommitHorizontal },
];

type Props = { project: Project; projects: Project[]; version: number; onProjectCreated: () => void };

/** The glass down the left: the open project's pages, then every project. Folds to a rail of icons, or away on a phone. */
export function AppSidebar({ project, projects, version, onProjectCreated }: Props) {
  const { open, isMobile } = useSidebar();
  const labelled = open || isMobile;
  const section = useLocation().pathname.split('/')[2] ?? '';

  return (
    <Sidebar collapsible="icon" value={section} aria-label="DevLog">
      <SidebarHeader>
        <div className="flex h-8.5 items-center justify-between">
          {labelled && <Link to={`/${project.slug}`} className="animate-fade rounded-lg px-1.5"><Logo /></Link>}
          <SidebarTrigger />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel><span>{project.name}</span></SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map(({ section: to, label, icon: Icon }) => (
                <SidebarMenuItem key={label}>
                  <SidebarMenuButton value={to} tooltip={label} render={<Link to={`/${project.slug}${to && `/${to}`}`} />}>
                    <Icon strokeWidth={1.75} />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {to === 'tasks' && <ActiveCount key={project.slug} slug={project.slug} version={version} />}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <ProjectList current={project} projects={projects} onCreated={onProjectCreated} />
      </SidebarContent>
      <SidebarFooter>
        <div className={`flex items-center ${labelled ? 'justify-between' : 'justify-center'}`}>
          {labelled && <ThemeSwitcher />}
          <SettingsButton slug={project.slug} open={section === 'settings'} />
        </div>
      </SidebarFooter>
    </Sidebar>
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

/** How many tasks are started or stuck, which moves while an agent works. */
function ActiveCount({ slug, version }: { slug: string; version: number }) {
  const { data } = useApi(() => api.projects.overview(slug), `active:${version}`);
  if (!data?.active.length) return null;
  return <SidebarMenuBadge title="In progress, in review or blocked">{data.active.length}</SidebarMenuBadge>;
}
