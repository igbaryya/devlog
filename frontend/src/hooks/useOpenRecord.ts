import { useSearchParams } from 'react-router-dom';

/** The task or bug whose panel is open, kept in the address as ?task=ID or ?bug=ID. Opening it again closes it, and so does null. */
export function useOpenRecord<T extends { id: string }>(records: T[], key: 'task' | 'bug') {
  const [params, setParams] = useSearchParams();
  const openId = params.get(key);
  const openRecord = records.find((record) => record.id === openId) ?? null;
  const open = (id: string | null) => setParams(id && id !== openId ? { [key]: id } : {}, { replace: true });
  return { openId, openRecord, open };
}
