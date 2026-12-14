import type { ReactNode } from 'react';
import { buttonClass } from '@/lib/formClasses';

export function FormField({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs leading-relaxed text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function FormActions({ saving, error, submitLabel, onCancel }: { saving: boolean; error: string | null; submitLabel: string; onCancel?: () => void }) {
  return (
    <div className="space-y-3 pt-1">
      {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && <button type="button" onClick={onCancel} className={buttonClass.ghost}>Cancel</button>}
        <button type="submit" disabled={saving} className={buttonClass.primary}>{saving ? 'Saving…' : submitLabel}</button>
      </div>
    </div>
  );
}
