import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { SidebarGroup, SidebarGroupAction, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from 'glisse';
import { ProjectMark } from '@/components/ProjectMark';
import type { Project } from '@/lib/api';

/** Every project, in the open sidebar, and where a new one is made. */
export function ProjectList({ current, projects, onNew }: { current: Project; projects: Project[]; onNew: () => void }) {
  return (
    <SidebarGroup className="animate-fade">
      <SidebarGroupLabel>Projects</SidebarGroupLabel>
      <SidebarGroupAction aria-label="New project" title="New project" onClick={onNew}><Plus /></SidebarGroupAction>
      <SidebarGroupContent>
        <SidebarMenu>
          {projects.map((project) => (
            <SidebarMenuItem key={project.slug}>
              <SidebarMenuButton value={`project:${project.slug}`} render={<Link to={`/${project.slug}`} />}>
                <ProjectMark name={project.name} current={project.slug === current.slug} />
                <span className={project.slug === current.slug ? 'font-semibold' : ''}>{project.name}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
