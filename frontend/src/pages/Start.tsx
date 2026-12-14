import { Navigate, useNavigate } from 'react-router-dom';
import { Glass } from 'glisse';
import { Logo } from '@/components/Logo';
import { ProjectForm } from '@/components/ProjectForm';
import { LoadError } from '@/components/Skeleton';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { lastProject } from '@/lib/projects';

/** Goes to the project used last. Without any project, this is where the first one is made. */
export function Start() {
  const navigate = useNavigate();
  const { data: projects, error } = useApi(api.projects.list, 'projects');

  if (error) return <div className="mx-auto max-w-lg p-8"><LoadError message={error} /></div>;
  if (!projects) return null;
  if (projects.length) {
    const last = lastProject();
    return <Navigate to={`/${projects.find((p) => p.slug === last)?.slug ?? projects[0].slug}`} replace />;
  }
  return (
    <main className="mx-auto min-h-dvh max-w-lg animate-rise px-6 py-16">
      <Logo />
      <h1 className="mt-12 font-serif text-4xl leading-tight font-semibold tracking-tight">You build. DevLog remembers.</h1>
      <p className="mt-4 mb-10 leading-relaxed text-muted-foreground">
        Your coding agent writes one journal entry a day and keeps the tasks current. Start with the project you’re working on.
      </p>
      <Glass className="glass-panel rounded-[1.375rem] p-6 md:p-8">
        <ProjectForm onSaved={(project) => navigate(`/${project.slug}`)} />
      </Glass>
    </main>
  );
}
