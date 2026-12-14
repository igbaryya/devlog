import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronsUpDown, Plus } from 'lucide-react';
import { Menu, MenuItem } from '@/components/Menu';
import { Modal } from '@/components/Modal';
import { ProjectForm } from '@/components/ProjectForm';
import type { Project } from '@/lib/api';

/** The project's initial on a tile: the same mark wherever the project is named. */
function ProjectMark({ name }: { name: string }) {
  return (
    <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/12 text-xs font-semibold text-primary">
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

export function ProjectSwitcher({ current, projects, onCreated }: { current: Project; projects: Project[]; onCreated: () => void }) {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  const created = (project: Project) => {
    setCreating(false);
    onCreated();
    navigate(`/${project.slug}`);
  };

  return (
    <>
      <Menu
        label="Switch project"
        className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-card px-2.5 py-2 text-left shadow-card transition-shadow hover:shadow-lift"
        trigger={
          <>
            <ProjectMark name={current.name} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{current.name}</span>
            <ChevronsUpDown size={14} className="shrink-0 text-muted-foreground" />
          </>
        }
      >
        <div className="w-56">
          {projects.map((project) => (
            <MenuItem key={project.slug} icon={<ProjectMark name={project.name} />} selected={project.slug === current.slug} onSelect={() => navigate(`/${project.slug}`)}>
              {project.name}
            </MenuItem>
          ))}
          <div className="my-1 border-t border-border" />
          <MenuItem icon={<span className="flex size-6 items-center justify-center text-muted-foreground"><Plus size={15} /></span>} onSelect={() => setCreating(true)}>
            New project
          </MenuItem>
        </div>
      </Menu>
      <Modal open={creating} title="New project" onClose={() => setCreating(false)}>
        <ProjectForm onSaved={created} onCancel={() => setCreating(false)} />
      </Modal>
    </>
  );
}
