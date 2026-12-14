import { useState, type FormEvent } from 'react';
import { FormActions, FormField } from '@/components/FormField';
import { PriorityMenu, StatusMenu } from '@/components/TaskMenus';
import type { TaskInput, TaskPriority, TaskStatus } from '@/lib/api';
import { inputClass } from '@/lib/formClasses';

export function TaskForm({ onCreate, onCancel }: { onCreate: (input: TaskInput) => void; onCancel: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [due, setDue] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onCreate({ title, description, status, priority, due: due || null });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <FormField label="Title">
        <input required autoFocus maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="What needs to happen?" />
      </FormField>
      <FormField label="Description">
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className={`${inputClass} resize-none`} placeholder="What this is about and why it matters" />
      </FormField>
      <div className="-mx-2 flex flex-wrap items-center gap-1">
        <StatusMenu status={status} onChange={setStatus} />
        <PriorityMenu priority={priority} onChange={setPriority} />
        <label className="flex items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted">
          Due
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="h-8 bg-transparent text-foreground focus:outline-none" />
        </label>
      </div>
      <FormActions saving={false} error={null} submitLabel="Create task" onCancel={onCancel} />
    </form>
  );
}
