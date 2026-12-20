import { useState, type FormEvent } from 'react';
import { FormActions, FormField } from '@/components/FormField';
import type { Milestone, MilestoneInput } from '@/lib/api';
import { inputClass } from '@/lib/formClasses';

type Props = { milestone?: Milestone; submitLabel: string; onSave: (input: MilestoneInput) => Promise<boolean>; onClose: () => void };

/** Plans a milestone, or rewrites the title and goal of `milestone`. What was typed stays when saving fails. */
export function MilestoneForm({ milestone, submitLabel, onSave, onClose }: Props) {
  const [title, setTitle] = useState(milestone?.title ?? '');
  const [goal, setGoal] = useState(milestone?.goal ?? '');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    if (await onSave({ title, goal })) return onClose();
    setSaving(false);
  };

  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && onClose()} className="space-y-5">
      <FormField label="Title">
        <input required autoFocus maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="Where is the work going?" />
      </FormField>
      <FormField label="Goal" hint={<>Markdown works here.{!milestone && ' Releases are added on its page, as the steps that get there.'}</>}>
        <textarea value={goal} onChange={(e) => setGoal(e.target.value)} className={`${inputClass} field-sizing-content min-h-32 resize-none leading-relaxed`} placeholder="How things are once it is reached, and how you’ll know" />
      </FormField>
      <FormActions saving={saving} error={null} submitLabel={submitLabel} onCancel={onClose} />
    </form>
  );
}
