import { useState } from 'react';
import { FormActions, FormField } from '@/components/FormField';
import { useSubmit } from '@/hooks/useSubmit';
import { api, type Project } from '@/lib/api';
import { inputClass } from '@/lib/formClasses';
import { slugify, taskPrefix, toPaths } from '@/lib/projects';

/** Creates a project, or edits `project`. The slug can be chosen only at the start: folders and task IDs are named after it. */
export function ProjectForm({ project, onSaved, onCancel }: { project?: Project; onSaved: (project: Project) => void; onCancel?: () => void }) {
  const [name, setName] = useState(project?.name ?? '');
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const [description, setDescription] = useState(project?.description ?? '');
  const [paths, setPaths] = useState(project?.paths.join('\n') ?? '');
  const slug = typedSlug ?? slugify(name);

  const { saving, error, submit } = useSubmit(() => {
    const fields = { name, description, paths: toPaths(paths) };
    return project ? api.projects.update(project.slug, fields) : api.projects.create({ ...fields, slug });
  }, onSaved);

  return (
    <form onSubmit={submit} className="space-y-5">
      <FormField label="Name">
        <input required autoFocus={!project} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="My project" />
      </FormField>
      {!project && (
        <FormField label="Slug" hint={<>Names the project’s folder and its tasks: {taskPrefix(slug) || 'ABC'}-001, {taskPrefix(slug) || 'ABC'}-002. It can’t be changed later.</>}>
          <input required value={slug} onChange={(e) => setTypedSlug(e.target.value)} className={`${inputClass} font-mono`} placeholder="my-project" />
        </FormField>
      )}
      <FormField label="Description">
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className={`${inputClass} resize-none`} placeholder="What it is, in a sentence or two" />
      </FormField>
      <FormField label="Code folders" hint="Full paths, one per line. An agent working in one of these folders keeps this project’s journal and tasks.">
        <textarea value={paths} onChange={(e) => setPaths(e.target.value)} rows={2} className={`${inputClass} resize-none font-mono`} placeholder="~/code/my-project" />
      </FormField>
      <FormActions saving={saving} error={error} submitLabel={project ? 'Save changes' : 'Create project'} onCancel={onCancel} />
    </form>
  );
}
