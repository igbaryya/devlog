import { LevelBars } from '@/components/TaskIcons';
import type { BugSeverity, BugStatus } from '@/lib/api';
import { severityLabel } from '@/lib/bugs';

const STATUS_COLOR: Record<BugStatus, string> = {
  open: 'text-status-blocked',
  'in-progress': 'text-status-in-progress',
  fixed: 'text-status-in-review',
  verified: 'text-status-done',
  'wont-fix': 'text-status-backlog',
};

const PIE_RADIUS = 2.25;
const PIE_LENGTH = 2 * Math.PI * PIE_RADIUS;

/** Each status in a shape of its own, so they differ in more than colour: a ring round a dot while it is open, half filled while
 * it is being fixed, a check in the ring once fixed, filled with the check when confirmed, and filled and crossed out when it stays. */
export function BugStatusIcon({ status, size = 15 }: { status: BugStatus; size?: number }) {
  const solid = status === 'verified' || status === 'wont-fix';
  const check = status === 'fixed' || status === 'verified';
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 16 16" fill="none" className={`shrink-0 transition-colors duration-300 ${STATUS_COLOR[status]}`}>
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" fill={solid ? 'currentColor' : 'none'} />
      {status === 'open' && <circle cx="8" cy="8" r="1.75" fill="currentColor" />}
      {status === 'in-progress' && (
        <circle cx="8" cy="8" r={PIE_RADIUS} stroke="currentColor" strokeWidth={PIE_RADIUS * 2} strokeDasharray={`${PIE_LENGTH / 2} ${PIE_LENGTH}`} transform="rotate(-90 8 8)" />
      )}
      {check && <path d="m5.2 8.2 1.9 1.9 3.7-4" className={solid ? 'stroke-card' : ''} stroke={solid ? undefined : 'currentColor'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
      {status === 'wont-fix' && <path d="m5.6 10.4 4.8-4.8" className="stroke-card" strokeWidth="1.7" strokeLinecap="round" />}
    </svg>
  );
}

const BARS: Record<BugSeverity, number> = { low: 1, medium: 2, high: 3, critical: 3 };

export function SeverityIcon({ severity }: { severity: BugSeverity }) {
  return <LevelBars level={BARS[severity]} alarming={severity === 'critical'} label={`${severityLabel(severity)} severity`} />;
}
