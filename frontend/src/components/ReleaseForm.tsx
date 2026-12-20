import { useState, type FormEvent } from 'react';
import { FormActions, FormField } from '@/components/FormField';
import { ReleaseStatusMenu } from '@/components/ReleaseMenus';
import type { ReleaseInput, ReleaseStatus } from '@/lib/api';
import { inputClass } from '@/lib/formClasses';

const dateLabelClass = 'flex items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted';

/** A release on the way to `milestone`. */
export function ReleaseForm({ milestone, onCreate, onCancel }: { milestone: string; onCreate: (input: ReleaseInput) => void; onCancel: () => void }) {
  const [title, setTitle] = useState('');
  const [version, setVersion] = useState('');
  const [status, setStatus] = useState<ReleaseStatus>('planned');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onCreate({ milestone, title, version: version.trim() || null, status, start: start || null, end: end || null });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <FormField label="Title">
        <input required autoFocus maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="What this step brings" />
      </FormField>
      <FormField label="Version" hint="What it is called in production. It can wait until it is known.">
        <input maxLength={60} value={version} onChange={(e) => setVersion(e.target.value)} className={`${inputClass} font-mono`} placeholder="v1.0.0" />
      </FormField>
      <div className="-mx-2 flex flex-wrap items-center gap-1">
        <ReleaseStatusMenu status={status} onChange={setStatus} />
        <label className={dateLabelClass}>
          Starts
          <input type="date" value={start} max={end || undefined} onChange={(e) => setStart(e.target.value)} className="h-8 bg-transparent text-foreground focus:outline-none" />
        </label>
        <label className={dateLabelClass}>
          Ends
          <input type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} className="h-8 bg-transparent text-foreground focus:outline-none" />
        </label>
      </div>
      <FormActions saving={false} error={null} submitLabel="Add release" onCancel={onCancel} />
    </form>
  );
}
