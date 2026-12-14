import { X } from 'lucide-react';
import { useLinger } from '@/hooks/useLinger';
import { dismissNotice, useNotice } from '@/lib/notice';

const FADE_MS = 200;

export function NoticeBar() {
  const notice = useNotice();
  const shown = useLinger(notice, FADE_MS);

  return (
    <div
      role="status"
      className={`pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 transition-[opacity,transform] duration-200 ${notice ? '' : 'translate-y-2 opacity-0'}`}
    >
      {shown && (
        <div className="pointer-events-auto flex max-w-lg items-center gap-3 rounded-xl border border-border bg-card py-2.5 pr-2 pl-4 text-sm shadow-float">
          <span className={shown.tone === 'error' ? 'text-destructive' : ''}>{shown.text}</span>
          <button type="button" onClick={dismissNotice} aria-label="Dismiss" className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
