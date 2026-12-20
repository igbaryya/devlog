import { Link } from 'react-router-dom';
import { ArrowUpRight, Milestone as MilestoneIcon } from 'lucide-react';
import { Menu, MenuItem } from '@/components/Menu';
import { ReleaseStatusIcon } from '@/components/ReleaseIcons';
import { useApi } from '@/hooks/useApi';
import { useProject } from '@/hooks/useProject';
import { api, type Milestone, type Release, type ReleaseStatus } from '@/lib/api';
import { iconButtonClass, menuTriggerClass } from '@/lib/formClasses';
import { findRelease, RELEASE_STATUSES, releasePath, releaseStatusLabel } from '@/lib/milestones';

export function ReleaseStatusMenu({ status, onChange }: { status: ReleaseStatus; onChange: (status: ReleaseStatus) => void }) {
  return (
    <Menu label={`Status: ${releaseStatusLabel(status)}`} trigger={<button className={menuTriggerClass}><ReleaseStatusIcon status={status} /> {releaseStatusLabel(status)}</button>}>
      {RELEASE_STATUSES.map(({ value, label }) => (
        <MenuItem key={value} icon={<ReleaseStatusIcon status={value} />} selected={value === status} onSelect={() => onChange(value)}>{label}</MenuItem>
      ))}
    </Menu>
  );
}

/** What it is called in production, such as v2.4.0, in the type of an ID. */
export function VersionChip({ version }: { version: string | null }) {
  if (!version) return null;
  return <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground" title="Its name in production">{version}</span>;
}

/** The milestone a release is a step toward, to move it to another. */
export function MilestoneMenu({ milestoneId, milestones, onChange }: { milestoneId: string; milestones: Milestone[]; onChange: (milestoneId: string) => void }) {
  const current = milestones.find((milestone) => milestone.id === milestoneId);
  const trigger = (
    <button className={menuTriggerClass}>
      <MilestoneIcon size={14} className="shrink-0 text-muted-foreground" /> <span className="truncate">{current?.title ?? milestoneId}</span>
    </button>
  );
  return (
    <Menu label={`Milestone: ${current?.title ?? milestoneId}`} trigger={trigger}>
      {milestones.map((milestone) => (
        <MenuItem key={milestone.id} selected={milestone.id === milestoneId} onSelect={() => onChange(milestone.id)}>{milestone.title}</MenuItem>
      ))}
    </Menu>
  );
}

/** The release a task or a bug ships in: one that isn't live yet, under its milestone, the one it is in already, or none. */
export function ReleaseLinkMenu({ releaseId, milestones, onChange }: { releaseId: string | null; milestones: Milestone[]; onChange: (releaseId: string | null) => void }) {
  const linked = findRelease(milestones, releaseId)?.release;
  const open = milestones
    .map((milestone) => ({ milestone, releases: milestone.releases.filter((release) => release.status !== 'live' || release.id === releaseId) }))
    .filter(({ releases }) => releases.length > 0);
  const trigger = (
    <button className={menuTriggerClass}>
      {linked && <ReleaseStatusIcon status={linked.status} />}
      <span className={`truncate ${releaseId ? '' : 'text-muted-foreground'}`}>{linked?.title ?? releaseId ?? 'None'}</span>
      {linked && <VersionChip version={linked.version} />}
    </button>
  );

  return (
    <Menu label={`Release: ${linked?.title ?? 'none'}`} trigger={trigger}>
      <MenuItem selected={!releaseId} onSelect={() => onChange(null)}>No release</MenuItem>
      {open.map(({ milestone, releases }) => (
        <div key={milestone.id}>
          <p className="truncate px-2.5 pt-2.5 pb-1 text-xs text-muted-foreground">{milestone.title}</p>
          {releases.map((release) => <ReleaseItem key={release.id} release={release} selected={release.id === releaseId} onSelect={() => onChange(release.id)} />)}
        </div>
      ))}
    </Menu>
  );
}

function ReleaseItem({ release, selected, onSelect }: { release: Release; selected: boolean; onSelect: () => void }) {
  return (
    <MenuItem icon={<ReleaseStatusIcon status={release.status} />} selected={selected} onSelect={onSelect}>
      {release.title}
      {release.version && <span className="ml-1.5 font-mono text-xs text-muted-foreground">{release.version}</span>}
    </MenuItem>
  );
}

/** A task's or a bug's release in its panel, and the way to the milestone it is in. Reads the milestones itself, as the history does. */
export function ReleaseField({ releaseId, onChange }: { releaseId: string | null; onChange: (releaseId: string | null) => void }) {
  const { project, version } = useProject();
  const { data: milestones } = useApi(() => api.milestones.list(project.slug), `milestones:${version}`);
  const found = findRelease(milestones ?? [], releaseId);
  return (
    <div className="flex min-w-0 items-center">
      <ReleaseLinkMenu releaseId={releaseId} milestones={milestones ?? []} onChange={onChange} />
      {found && (
        <Link to={releasePath(project.slug, found.milestone.id, found.release.id)} aria-label={`Open ${found.release.title}`} title={`Open ${found.release.title} in ${found.milestone.title}`} className={iconButtonClass}>
          <ArrowUpRight size={15} />
        </Link>
      )}
    </div>
  );
}
