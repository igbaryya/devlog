import { useState } from 'react';
import { AddButton } from '@/components/AddButton';
import { ChangeForm } from '@/components/ChangeForm';
import { ChangeList } from '@/components/ChangeList';
import type { ChangelogEntry } from '@/lib/api';
import { datedByline, latestFirst, type ChangeActions } from '@/lib/changelog';

/** What changed for a task or a bug and the commits it is in, the latest day first. */
export function ChangelogEditor({ owner, actions }: { owner: { id: string; changelog: ChangelogEntry[] }; actions: ChangeActions }) {
  const [adding, setAdding] = useState(false);

  return (
    <div>
      {adding ? (
        <ChangeForm submitLabel="Add" onSave={(input) => actions.addChange(owner.id, input)} onClose={() => setAdding(false)} />
      ) : (
        <AddButton label="Add change" onClick={() => setAdding(true)} />
      )}
      <ChangeList ownerId={owner.id} entries={latestFirst(owner.changelog)} byline={datedByline} actions={actions} />
    </div>
  );
}
