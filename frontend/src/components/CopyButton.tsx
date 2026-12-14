import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { iconButtonClass } from '@/lib/formClasses';

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button type="button" onClick={copy} aria-label={label} title={copied ? 'Copied' : label} className={iconButtonClass}>
      {copied ? <Check size={14} className="text-success" /> : <Copy size={14} />}
    </button>
  );
}
