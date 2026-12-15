import { useState } from 'react';
import { AddButton } from '@/components/AddButton';
import { ChangeForm } from '@/components/ChangeForm';
import { ChangeList } from '@/components/ChangeList';
import type { TaskActions } from '@/hooks/useTasks';
import type { Task } from '@/lib/api';
import { datedByline, latestFirst } from '@/lib/changelog';

/** What changed for a task and the commits it is in, the latest day first. */
export function TaskChangelog({ task, actions }: { task: Task; actions: TaskActions }) {
  const [adding, setAdding] = useState(false);

  return (
    <div>
      {adding ? (
        <ChangeForm submitLabel="Add" onSave={(input) => actions.addChange(task.id, input)} onClose={() => setAdding(false)} />
      ) : (
        <AddButton label="Add change" onClick={() => setAdding(true)} />
      )}
      <ChangeList taskId={task.id} entries={latestFirst(task.changelog)} byline={datedByline} actions={actions} />
    </div>
  );
}
