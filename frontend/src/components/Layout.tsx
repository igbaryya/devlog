import { useCallback, useEffect, useState } from 'react';
import { Navigate, Outlet, useParams } from 'react-router-dom';
import { SidebarProvider } from 'glisse';
import { AppSidebar } from '@/components/AppSidebar';
import { SearchPalette } from '@/components/SearchPalette';
import { LoadError } from '@/components/Skeleton';
import { useApi } from '@/hooks/useApi';
import type { ProjectContext } from '@/hooks/useProject';
import { useProjectEvents } from '@/hooks/useProjectEvents';
import { useShortcut } from '@/hooks/useShortcut';
import { api } from '@/lib/api';
import { rememberProject } from '@/lib/projects';

const SIDEBAR_KEY = 'devlog-sidebar';

function readSidebarOpen(): boolean {
  try { return localStorage.getItem(SIDEBAR_KEY) !== 'closed'; } catch { return true; }
}

/** The frame around every page of a project: the sidebar stays, the page on the right changes. */
export function Layout() {
  const { slug } = useParams();
  const versions = useProjectEvents(slug);
  const { data: projects, error, loading, refetch } = useApi(api.projects.list, `projects:${versions.all}`);
  const needsYou = useApi(() => api.projects.needsYou(slug!), `needs-you:${slug}:${versions.project}`);
  const [sidebarOpen, setSidebarOpen] = useState(readSidebarOpen);
  const [searching, setSearching] = useState(false);
  const project = projects?.find((p) => p.slug === slug);
  const openSearch = useCallback(() => setSearching(true), []);
  useShortcut('k', openSearch);

  useEffect(() => {
    if (project) rememberProject(project.slug);
  }, [project]);

  const changeSidebar = (open: boolean) => {
    setSidebarOpen(open);
    try { localStorage.setItem(SIDEBAR_KEY, open ? 'open' : 'closed'); } catch { /* still applies for this visit */ }
  };

  if (!projects) return error ? <div className="mx-auto max-w-lg p-8"><LoadError message={error} /></div> : null;
  // A project that was just created isn't in the list until it has been read again.
  if (!project) return loading ? null : <Navigate to="/" replace />;

  return (
    <SidebarProvider open={sidebarOpen} onOpenChange={changeSidebar} className="shell h-dvh overflow-hidden">
      <AppSidebar project={project} projects={projects} version={versions.project} onProjectCreated={refetch} />
      <main key={project.slug} className="min-w-0 flex-1">
        <Outlet context={{ project, projects, version: versions.project, refetchProjects: refetch, openSearch, needsYou } satisfies ProjectContext} />
      </main>
      <SearchPalette key={`search:${project.slug}`} slug={project.slug} version={versions.project} open={searching} onClose={() => setSearching(false)} />
    </SidebarProvider>
  );
}
