import { useState, type FormEvent } from 'react';
import { BugStatusMenu, SeverityMenu, TagMenu, TaskLinkMenu } from '@/components/BugMenus';
import { FormActions, FormField } from '@/components/FormField';
import type { BugInput, BugSeverity, BugStatus, Task } from '@/lib/api';
import { inputClass } from '@/lib/formClasses';

type Props = { tasks: Task[]; tags: string[]; onCreate: (input: BugInput) => void; onCancel: () => void };

export function BugForm({ tasks, tags: known, onCreate, onCancel }: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<BugStatus>('open');
  const [severity, setSeverity] = useState<BugSeverity>('medium');
  const [task, setTask] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onCreate({ title, description, status, severity, task, tags });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <FormField label="Title">
        <input required autoFocus maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="What goes wrong?" />
      </FormField>
      <FormField label="Description">
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={5}
          className={`${inputClass} resize-none`}
          placeholder="How to make it happen, what should happen, and what happens instead"
        />
      </FormField>
      <div className="-mx-2 flex flex-wrap items-center gap-1">
        <BugStatusMenu status={status} onChange={setStatus} />
        <SeverityMenu severity={severity} onChange={setSeverity} />
        <TaskLinkMenu taskId={task} tasks={tasks} onChange={setTask} />
        <TagMenu tags={tags} known={known} onChange={setTags} />
      </div>
      <FormActions saving={false} error={null} submitLabel="Report bug" onCancel={onCancel} />
    </form>
  );
}
