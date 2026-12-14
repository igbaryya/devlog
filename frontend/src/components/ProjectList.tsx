import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { SidebarGroup, SidebarGroupAction, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from 'glisse';
import { Modal } from '@/components/Modal';
import { ProjectForm } from '@/components/ProjectForm';
import type { Project } from '@/lib/api';

/** Every project, in the sidebar, and where a new one is made. */
export function ProjectList({ current, projects, onCreated }: { current: Project; projects: Project[]; onCreated: () => void }) {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  const created = (project: Project) => {
    setCreating(false);
    onCreated();
    navigate(`/${project.slug}`);
  };

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Projects</SidebarGroupLabel>
      <SidebarGroupAction aria-label="New project" title="New project" onClick={() => setCreating(true)}><Plus /></SidebarGroupAction>
      <SidebarGroupContent>
        <SidebarMenu>
          {projects.map((project) => (
            <SidebarMenuItem key={project.slug}>
              <SidebarMenuButton value={`project:${project.slug}`} tooltip={project.name} render={<Link to={`/${project.slug}`} />}>
                <ProjectMark name={project.name} current={project.slug === current.slug} />
                <span className={project.slug === current.slug ? 'font-semibold' : ''}>{project.name}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
      <Modal open={creating} title="New project" onClose={() => setCreating(false)}>
        <ProjectForm onSaved={created} onCancel={() => setCreating(false)} />
      </Modal>
    </SidebarGroup>
  );
}

/** The project's initial on a tile, filled in for the one that is open. */
function ProjectMark({ name, current }: { name: string; current: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex size-4.5 shrink-0 items-center justify-center rounded-[5px] text-[10px] font-bold transition-colors ${current ? 'bg-fill text-white' : 'bg-primary/15 text-primary'}`}
    >
      {[...name][0]?.toUpperCase()}
    </span>
  );
}
