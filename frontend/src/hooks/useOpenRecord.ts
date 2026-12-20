import { useSearchParams } from 'react-router-dom';

/** The task, bug or release whose panel is open, kept in the address as ?task=ID, ?bug=ID or ?release=ID. Opening it again closes it, and so does null. */
export function useOpenRecord<T extends { id: string }>(records: T[], key: 'task' | 'bug' | 'release') {
  const [params, setParams] = useSearchParams();
  const openId = params.get(key);
  const openRecord = records.find((record) => record.id === openId) ?? null;
  const open = (id: string | null) => setParams(id && id !== openId ? { [key]: id } : {}, { replace: true });
  return { openId, openRecord, open };
}
