import type { TaskPriority, TaskStatus } from '@/lib/api';
import { priorityLabel } from '@/lib/tasks';

const STATUS_COLOR: Record<TaskStatus, string> = {
  backlog: 'text-status-backlog',
  todo: 'text-status-todo',
  'in-progress': 'text-status-in-progress',
  'in-review': 'text-status-in-review',
  done: 'text-status-done',
  blocked: 'text-status-blocked',
};

/** How far round the circle is filled, so the statuses differ in shape and not only in colour. */
const FILLED: Partial<Record<TaskStatus, number>> = { 'in-progress': 0.5, 'in-review': 0.75 };

const PIE_RADIUS = 2.25;
const PIE_LENGTH = 2 * Math.PI * PIE_RADIUS;

export function StatusIcon({ status, size = 15 }: { status: TaskStatus; size?: number }) {
  const filled = FILLED[status];
  const solid = status === 'done' || status === 'blocked';
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 16 16" fill="none" className={`shrink-0 transition-colors duration-300 ${STATUS_COLOR[status]}`}>
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" strokeDasharray={status === 'backlog' ? '2 2.2' : undefined} fill={solid ? 'currentColor' : 'none'} />
      {filled && (
        <circle cx="8" cy="8" r={PIE_RADIUS} stroke="currentColor" strokeWidth={PIE_RADIUS * 2} strokeDasharray={`${PIE_LENGTH * filled} ${PIE_LENGTH}`} transform="rotate(-90 8 8)" />
      )}
      {status === 'done' && <path d="m5.2 8.2 1.9 1.9 3.700-4" className="stroke-card" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
      {status === 'blocked' && <path d="M5.2 8h5.6" className="stroke-card" strokeWidth="1.8" strokeLinecap="round" />}
    </svg>
  );
}

const BARS: Record<TaskPriority, number> = { low: 1, medium: 2, high: 3, urgent: 3 };

export function PriorityIcon({ priority }: { priority: TaskPriority }) {
  return <LevelBars level={BARS[priority]} alarming={priority === 'urgent'} label={`${priorityLabel(priority)} priority`} />;
}

/** How much something matters, in one to three bars; in the colour of trouble when it is `alarming`. */
export function LevelBars({ level, alarming, label }: { level: number; alarming: boolean; label: string }) {
  return (
    <svg role="img" aria-label={label} width="14" height="14" viewBox="0 0 14 14" className={`shrink-0 ${alarming ? 'text-status-blocked' : 'text-muted-foreground'}`}>
      {[0, 1, 2].map((i) => (
        <rect key={i} x={1 + i * 4.5} y={9 - i * 3.5} width="3" height={4 + i * 3.5} rx="1" fill="currentColor" opacity={i < level ? 1 : 0.25} />
      ))}
    </svg>
  );
}
