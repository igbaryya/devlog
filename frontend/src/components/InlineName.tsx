import { useInlineEdit } from '@/hooks/useInlineEdit';

/** A name that is edited where it stands. Enter or a click elsewhere saves it; left empty, it goes back to what it was. */
export function InlineName({ name, label, maxLength, onRename, className }: {
  name: string;
  label: string;
  maxLength: number;
  onRename: (name: string) => Promise<boolean>;
  className: string;
}) {
  const edit = useInlineEdit(name, '', onRename);
  return (
    <input
      value={edit.text}
      onChange={(e) => edit.change(e.target.value)}
      onBlur={() => (edit.text.trim() ? edit.commit() : edit.cancel())}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      aria-label={label}
      maxLength={maxLength}
      className={`bg-transparent transition-colors focus:outline-none ${className}`}
    />
  );
}
