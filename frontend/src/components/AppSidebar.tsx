import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Home, ListTodo, Search, Settings } from 'lucide-react';
import {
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
import { SEARCH_SHORTCUT } from '@/hooks/useSearchShortcut';
import { api, type Project } from '@/lib/api';

const NAV = [
  { section: '', label: 'Overview', icon: Home },
  { section: 'journal', label: 'Journal', icon: BookOpen },
  { section: 'tasks', label: 'Tasks', icon: ListTodo },
  { section: 'settings', label: 'Settings', icon: Settings },
];

type Props = { project: Project; projects: Project[]; version: number; onSearch: () => void; onProjectCreated: () => void };

/** The glass down the left: the open project's pages, then every project. Folds to a rail of icons, or away on a phone. */
export function AppSidebar({ project, projects, version, onSearch, onProjectCreated }: Props) {
  const { open, isMobile, setOpenMobile } = useSidebar();
  const labelled = open || isMobile;
  const section = useLocation().pathname.split('/')[2] ?? '';

  const search = () => {
    setOpenMobile(false);
    onSearch();
  };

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
              <SidebarMenuItem>
                <SidebarMenuButton value="search" tooltip={`Search ${SEARCH_SHORTCUT}`} aria-keyshortcuts="Meta+K Control+K" onClick={search}>
                  <Search strokeWidth={1.75} />
                  <span>Search</span>
                </SidebarMenuButton>
                <SidebarMenuBadge aria-hidden>{SEARCH_SHORTCUT}</SidebarMenuBadge>
              </SidebarMenuItem>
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
      {labelled && <SidebarFooter><div><ThemeSwitcher /></div></SidebarFooter>}
    </Sidebar>
  );
}

/** How many tasks are started or stuck, which moves while an agent works. */
function ActiveCount({ slug, version }: { slug: string; version: number }) {
  const { data } = useApi(() => api.projects.overview(slug), `active:${version}`);
  if (!data?.active.length) return null;
  return <SidebarMenuBadge title="In progress, in review or blocked">{data.active.length}</SidebarMenuBadge>;
}
