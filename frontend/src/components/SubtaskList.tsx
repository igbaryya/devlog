import { Check, X } from 'lucide-react';
import { QuickAdd } from '@/components/QuickAdd';
import type { TaskActions } from '@/hooks/useTasks';
import { useInlineEdit } from '@/hooks/useInlineEdit';
import type { Subtask, Task } from '@/lib/api';

/** A task's subtasks: check, rename, delete, add. */
export function SubtaskList({ task, actions }: { task: Task; actions: TaskActions }) {
  return (
    <div>
      <ul>
        {task.subtasks.map((subtask) => (
          <SubtaskRow
            key={subtask.id}
            subtask={subtask}
            onToggle={() => actions.updateSubtask(task.id, subtask.id, { done: !subtask.done })}
            onRename={(title) => actions.updateSubtask(task.id, subtask.id, { title })}
            onRemove={() => actions.removeSubtask(task.id, subtask.id)}
          />
        ))}
      </ul>
      <QuickAdd label="Add subtask" placeholder="What’s one step of this?" onAdd={(title) => actions.addSubtask(task.id, title)} />
    </div>
  );
}

function SubtaskRow({ subtask, onToggle, onRename, onRemove }: {
  subtask: Subtask;
  onToggle: () => void;
  onRename: (title: string) => Promise<boolean>;
  onRemove: () => void;
}) {
  const title = useInlineEdit(subtask.title, '', onRename);

  return (
    <li className="group flex items-center gap-2.5 rounded-lg px-2 py-1 transition-colors hover:bg-muted/60">
      <button
        type="button"
        role="checkbox"
        aria-checked={subtask.done}
        aria-label={subtask.title}
        onClick={onToggle}
        className={`flex size-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors duration-200 ${
          subtask.done ? 'border-status-done bg-status-done text-card' : 'border-input hover:border-primary'
        }`}
      >
        <Check size={11} strokeWidth={3} className={`transition-transform duration-200 ${subtask.done ? 'scale-100' : 'scale-0'}`} />
      </button>
      <input
        value={title.text}
        onChange={(e) => title.change(e.target.value)}
        onBlur={() => (title.text.trim() ? title.commit() : title.cancel())}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        aria-label={`Title of ${subtask.id}`}
        maxLength={300}
        className={`min-w-0 flex-1 truncate bg-transparent py-0.5 text-sm transition-colors focus:outline-none ${subtask.done ? 'text-muted-foreground line-through decoration-muted-foreground/50' : ''}`}
      />
      <span className="font-mono text-[11px] text-muted-foreground/80">{subtask.id.split('_')[1]}</span>
      <button type="button" onClick={onRemove} aria-label={`Delete ${subtask.id}`} className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100">
        <X size={13} />
      </button>
    </li>
  );
}
