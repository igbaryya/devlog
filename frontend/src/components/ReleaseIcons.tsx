import type { ReleaseStatus } from '@/lib/api';

const STATUS_COLOR: Record<ReleaseStatus, string> = {
  planned: 'text-status-todo',
  'in-progress': 'text-status-in-progress',
  live: 'text-status-done',
};

const PIE_RADIUS = 2.25;
const PIE_LENGTH = 2 * Math.PI * PIE_RADIUS;

/** As a task's status: a dashed ring while it is only planned, half filled while it is built, and filled with a check once it is live. */
export function ReleaseStatusIcon({ status, size = 15 }: { status: ReleaseStatus; size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 16 16" fill="none" className={`shrink-0 transition-colors duration-300 ${STATUS_COLOR[status]}`}>
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" strokeDasharray={status === 'planned' ? '2 2.2' : undefined} fill={status === 'live' ? 'currentColor' : 'none'} />
      {status === 'in-progress' && (
        <circle cx="8" cy="8" r={PIE_RADIUS} stroke="currentColor" strokeWidth={PIE_RADIUS * 2} strokeDasharray={`${PIE_LENGTH / 2} ${PIE_LENGTH}`} transform="rotate(-90 8 8)" />
      )}
      {status === 'live' && <path d="m5.2 8.2 1.9 1.9 3.7-4" className="stroke-card" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}
