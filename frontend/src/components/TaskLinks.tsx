import { Link } from 'react-router-dom';
import { StatusIcon } from '@/components/TaskIcons';
import { DueDate, SubtaskCount } from '@/components/TaskMeta';
import type { Task } from '@/lib/api';
import { timeAgo } from '@/lib/time';

/** Tasks to open on the board, each with when it was finished or what is left of it. */
export function TaskLinks({ slug, tasks, empty }: { slug: string; tasks: Task[]; empty: string }) {
  if (!tasks.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="-mx-2">
      {tasks.map((task) => (
        <li key={task.id}>
          <Link to={`/${slug}/tasks?task=${task.id}`} className="flex gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-muted">
            <span className="mt-0.5"><StatusIcon status={task.status} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm leading-snug break-words">{task.title}</span>
              <span className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="font-mono text-[11px]">{task.id}</span>
                {task.completed ? <span>{timeAgo(task.completed)}</span> : <><DueDate task={task} /><SubtaskCount task={task} /></>}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
