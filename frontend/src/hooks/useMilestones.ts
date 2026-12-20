import { useApi } from '@/hooks/useApi';
import { useListChanges } from '@/hooks/useListChanges';
import { api, type Milestone, type MilestoneInput, type MilestonePatch, type Release, type ReleaseInput, type ReleasePatch } from '@/lib/api';

export type MilestoneActions = {
  create: (input: MilestoneInput) => Promise<Milestone | null>;
  update: (id: string, patch: MilestonePatch) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
  createRelease: (input: ReleaseInput) => Promise<boolean>;
  updateRelease: (id: string, patch: ReleasePatch) => Promise<boolean>;
  removeRelease: (id: string) => Promise<boolean>;
};

/** A project's milestones with their releases, and everything that changes them, each change shown at once (useListChanges). */
export function useMilestones(slug: string, version: number) {
  const { data, error, loading, refetch } = useApi(() => api.milestones.list(slug), `milestones:${version}`);
  const { items: milestones, run } = useListChanges(data, refetch);
  const withRelease = (id: string, change: (release: Release) => Release | null) =>
    milestones.map((milestone) => ({ ...milestone, releases: milestone.releases.flatMap((release) => (release.id === id ? change(release) ?? [] : release)) }));

  const actions: MilestoneActions = {
    // The new milestone's page opens next, so this answers with it.
    create: async (input) => {
      let created: Milestone | null = null;
      await run(async () => (created = await api.milestones.create(slug, input)));
      return created;
    },
    update: (id, patch) => run(() => api.milestones.update(slug, id, patch), milestones.map((m) => (m.id === id ? { ...m, ...patch } : m))),
    remove: (id) => run(() => api.milestones.remove(slug, id), milestones.filter((m) => m.id !== id)),
    createRelease: (input) => run(() => api.releases.create(slug, input)),
    updateRelease: (id, patch) => run(() => api.releases.update(slug, id, patch), withRelease(id, (release) => ({ ...release, ...patch }))),
    removeRelease: (id) => run(() => api.releases.remove(slug, id), withRelease(id, () => null)),
  };

  return { milestones, actions, error, loading: loading && !data };
}
