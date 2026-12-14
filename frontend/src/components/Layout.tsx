import { useEffect } from 'react';
import { NavLink, Navigate, Outlet, useParams } from 'react-router-dom';
import { BookOpen, Home, ListTodo, Settings } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { ProjectSwitcher } from '@/components/ProjectSwitcher';
import { LoadError } from '@/components/Skeleton';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { useApi } from '@/hooks/useApi';
import type { ProjectContext } from '@/hooks/useProject';
import { useProjectEvents } from '@/hooks/useProjectEvents';
import { api } from '@/lib/api';
import { rememberProject } from '@/lib/projects';

const NAV = [
  { to: '', label: 'Overview', icon: Home },
  { to: '/journal', label: 'Journal', icon: BookOpen },
  { to: '/tasks', label: 'Tasks', icon: ListTodo },
  { to: '/settings', label: 'Settings', icon: Settings },
];

/** The frame around every page of a project: the sidebar stays, the page on the right changes. */
export function Layout() {
  const { slug } = useParams();
  const versions = useProjectEvents(slug);
  const { data: projects, error, loading, refetch } = useApi(api.projects.list, `projects:${versions.all}`);
  const project = projects?.find((p) => p.slug === slug);

  useEffect(() => {
    if (project) rememberProject(project.slug);
  }, [project]);

  if (!projects) return error ? <div className="mx-auto max-w-lg p-8"><LoadError message={error} /></div> : null;
  // A project that was just created isn't in the list until it has been read again.
  if (!project) return loading ? null : <Navigate to="/" replace />;

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-4 border-b border-border p-4 md:w-60 md:gap-6 md:border-r md:border-b-0">
        <NavLink to={`/${project.slug}`} end className="px-1.5 pt-1">
          <Logo />
        </NavLink>
        <ProjectSwitcher current={project} projects={projects} onCreated={refetch} />
        <nav className="flex gap-0.5 overflow-x-auto md:flex-col">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={label}
              to={`/${project.slug}${to}`}
              end={to === ''}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                  isActive ? 'bg-primary/10 font-medium text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`
              }
            >
              <Icon size={16} className="hidden sm:block" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden px-1 md:mt-auto md:block">
          <ThemeSwitcher />
        </div>
      </aside>
      <main key={project.slug} className="min-w-0 flex-1 animate-fade overflow-auto">
        <Outlet context={{ project, projects, version: versions.project, refetchProjects: refetch } satisfies ProjectContext} />
      </main>
    </div>
  );
}
