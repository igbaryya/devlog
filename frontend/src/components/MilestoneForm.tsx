import { useState, type FormEvent } from 'react';
import { FormActions, FormField } from '@/components/FormField';
import type { MilestoneInput } from '@/lib/api';
import { inputClass } from '@/lib/formClasses';

export function MilestoneForm({ onCreate, onCancel }: { onCreate: (input: MilestoneInput) => void; onCancel: () => void }) {
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onCreate({ title, goal });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <FormField label="Title">
        <input required autoFocus maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="Where is the work going?" />
      </FormField>
      <FormField label="Goal" hint="Markdown works here. Releases are added on its page, as the steps that get there.">
        <textarea value={goal} onChange={(e) => setGoal(e.target.value)} rows={5} className={`${inputClass} resize-none`} placeholder="How things are once it is reached, and how you’ll know" />
      </FormField>
      <FormActions saving={false} error={null} submitLabel="Create milestone" onCancel={onCancel} />
    </form>
  );
}
