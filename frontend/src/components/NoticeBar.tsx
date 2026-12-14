import { X } from 'lucide-react';
import { Glass } from 'glisse';
import { useLinger } from '@/hooks/useLinger';
import { iconButtonClass } from '@/lib/formClasses';
import { dismissNotice, useNotice } from '@/lib/notice';

const FADE_MS = 200;

export function NoticeBar() {
  const notice = useNotice();
  const shown = useLinger(notice, FADE_MS);

  return (
    <div
      role="status"
      className={`pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 transition-transform duration-200 ${notice ? '' : 'translate-y-2'}`}
    >
      {shown && (
        <Glass className={`glass-panel pointer-events-auto flex max-w-lg items-center gap-3 rounded-3xl py-2 pr-2 pl-4.5 text-sm transition-opacity duration-200 ${notice ? '' : 'opacity-0'}`}>
          <span className={shown.tone === 'error' ? 'text-destructive' : ''}>{shown.text}</span>
          <button type="button" onClick={dismissNotice} aria-label="Dismiss" className={`${iconButtonClass} rounded-full`}>
            <X size={14} />
          </button>
        </Glass>
      )}
    </div>
  );
}
