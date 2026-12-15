import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Menu, MenuItem } from '@/components/Menu';
import { ProjectMark } from '@/components/ProjectMark';
import type { Project } from '@/lib/api';

/** The open project where the sidebar is folded: its tile stands where its name was, and opens the list of projects. */
export function ProjectSwitcher({ current, projects, onNew }: { current: Project; projects: Project[]; onNew: () => void }) {
  const navigate = useNavigate();
  return (
    <Menu
      label={`Project: ${current.name}`}
      trigger={<button className="animate-fade rounded-lg outline-offset-2 transition-[filter] hover:brightness-110"><ProjectMark name={current.name} current size="md" /></button>}
    >
      {projects.map((project) => (
        <MenuItem
          key={project.slug}
          icon={<ProjectMark name={project.name} current={project.slug === current.slug} />}
          selected={project.slug === current.slug}
          onSelect={() => navigate(`/${project.slug}`)}
        >
          {project.name}
        </MenuItem>
      ))}
      <div className="mx-2.5 my-1.5 border-t border-border" />
      <MenuItem icon={<Plus size={14} className="mx-0.5 text-muted-foreground" />} onSelect={onNew}>New project</MenuItem>
    </Menu>
  );
}
