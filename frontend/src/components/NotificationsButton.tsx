import { Bell } from 'lucide-react';
import { Button } from 'glisse';
import { NeedsYou } from '@/components/NeedsYou';
import { Popover } from '@/components/Popover';
import { LoadError } from '@/components/Skeleton';
import { useProject } from '@/hooks/useProject';

/** What waits for the developer, behind a bell on the bar that counts it, on every page. For now, that is what needs them. */
export function NotificationsButton() {
  const { project, needsYou: { data, error } } = useProject();
  const count = data?.length ?? 0;
  return (
    <div className="relative flex">
      <Popover label={count ? `Notifications: ${count} waiting for you` : 'Notifications'} role="dialog" trigger={<Button size="md" icon={<Bell />} />}>
        <div className="w-96 max-w-[calc(100vw-3.5rem)]">
          <h2 className="px-2.5 pt-1.5 pb-1 text-xs text-muted-foreground">Needs you</h2>
          {error ? <LoadError message={error} /> : data && <NeedsYou slug={project.slug} needs={data} />}
        </div>
      </Popover>
      {count > 0 && (
        <span aria-hidden className="pointer-events-none absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
          {count}
        </span>
      )}
    </div>
  );
}
