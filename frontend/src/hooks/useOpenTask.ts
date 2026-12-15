import { useSearchParams } from 'react-router-dom';
import type { Task } from '@/lib/api';

/** The task whose panel is open, kept in the address as ?task=ID. Opening it again closes it, and so does null. */
export function useOpenTask(tasks: Task[]) {
  const [params, setParams] = useSearchParams();
  const openId = params.get('task');
  const openTask = tasks.find((task) => task.id === openId) ?? null;
  const open = (id: string | null) => setParams(id && id !== openId ? { task: id } : {}, { replace: true });
  return { openId, openTask, open };
}
