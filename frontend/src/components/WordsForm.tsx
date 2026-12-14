import { useState } from 'react';
import { FormActions, FormField } from '@/components/FormField';
import { useSubmit } from '@/hooks/useSubmit';
import { api, type Project } from '@/lib/api';
import { inputClass } from '@/lib/formClasses';
import { formatWords, parseWords } from '@/lib/words';

/** The project's own names for things. Until the developer types, it shows what agents add. */
export function WordsForm({ project, onSaved }: { project: Project; onSaved: () => void }) {
  const [draft, setDraft] = useState<{ text: string; base: string[][] } | null>(null);
  const text = draft?.text ?? formatWords(project.words);

  const { saving, error, submit } = useSubmit(
    async () => api.projects.saveWords(project.slug, { words: parseWords(text), baseWords: draft?.base ?? project.words }),
    () => {
      setDraft(null);
      onSaved();
    }
  );

  return (
    <form onSubmit={submit} className="space-y-5">
      <FormField label="Names for the same thing" hint="One name on each line, then = and the words the journal uses for it, with commas between several. Agents add to this list, but never what you took out.">
        <textarea
          value={text}
          onChange={(e) => setDraft({ text: e.target.value, base: draft?.base ?? project.words })}
          rows={Math.min(12, Math.max(3, text.split('\n').length + 1))}
          className={`${inputClass} resize-none leading-relaxed`}
          placeholder="Jenkins = build server"
        />
      </FormField>
      <FormActions saving={saving} error={error} submitLabel="Save names" />
    </form>
  );
}
