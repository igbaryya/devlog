import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from 'glisse';
import { CopyButton } from '@/components/CopyButton';
import { Modal } from '@/components/Modal';
import { Page } from '@/components/Page';
import { ProjectForm } from '@/components/ProjectForm';
import { LoadError } from '@/components/Skeleton';
import { WordsForm } from '@/components/WordsForm';
import { useApi } from '@/hooks/useApi';
import { useProject } from '@/hooks/useProject';
import { useSubmit } from '@/hooks/useSubmit';
import { api, type Settings as SettingsData } from '@/lib/api';
import { inputClass } from '@/lib/formClasses';
import { notify } from '@/lib/notice';
import { actorLabel } from '@/lib/tasks';
import { formatLongDay, timeAgo } from '@/lib/time';

const REFRESH_MS = 15_000;

export function Settings() {
  const { project, refetchProjects } = useProject();
  const { data, error, refetch } = useApi(api.settings, 'settings');

  useEffect(() => {
    const timer = setInterval(refetch, REFRESH_MS);
    return () => clearInterval(timer);
  });

  const saved = (message: string) => () => {
    refetchProjects();
    notify(message);
  };

  return (
    <Page title="Settings" width="max-w-4xl">
      <div className="space-y-5">
        <Group title="Project" about="What the project is called and where its code lives.">
          <ProjectForm project={project} onSaved={saved('Project saved')} />
        </Group>
        <Group title="Search words" about="The journal is in plain English. With your own names for things here, search finds them too.">
          <WordsForm project={project} onSaved={saved('Names saved')} />
        </Group>
        <Group title="Details" about="Set when the project was created.">
          <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-y-3 text-sm [&>dt]:text-muted-foreground">
            <dt>Slug</dt>
            <dd className="font-mono">{project.slug}</dd>
            <dt>Task IDs</dt>
            <dd className="font-mono">{project.taskPrefix}-001</dd>
            <dt>Created</dt>
            <dd>{formatLongDay(project.created)}</dd>
            <dt>Stored in</dt>
            <dd className="font-mono break-all">{data && `${data.dataDir}/projects/${project.slug}`}</dd>
          </dl>
        </Group>
        <Group title="Agents" about="Connected agents write the journal and keep the tasks current while they work in this project’s code folders.">
          {error && <LoadError message={error} />}
          {data && <Agents mcp={data.mcp} hasPaths={project.paths.length > 0} />}
        </Group>
        <Group title="Delete project" about="Takes the journal and tasks out of DevLog.">
          <DeleteProject />
        </Group>
      </div>
    </Page>
  );
}

function Group({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  return (
    <section className="pane grid gap-x-10 gap-y-5 p-6 md:grid-cols-[13rem_minmax(0,1fr)] md:p-7">
      <div>
        <h2 className="font-medium">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{about}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Agents({ mcp, hasPaths }: { mcp: SettingsData['mcp']; hasPaths: boolean }) {
  const command = `claude mcp add --transport http --scope user ${mcp.name} ${mcp.url}`;
  return (
    <div className="space-y-5 text-sm">
      <div>
        <p className="mb-2">To connect Claude Code, run this once in a terminal:</p>
        <Snippet text={command} label="Copy command" />
        <p className="mt-2 text-muted-foreground">Any other MCP client can connect to <span className="font-mono text-xs">{mcp.url}</span>.</p>
      </div>
      <div>
        <p className="mb-2 leading-relaxed">
          Agents sometimes finish without writing anything down. To have Claude Code reminded when that happens, merge these hooks into{' '}
          <span className="font-mono text-xs">~/.claude/settings.json</span>:
        </p>
        <Snippet text={JSON.stringify(mcp.claudeHooks, null, 2)} label="Copy hooks" />
      </div>
      {!hasPaths && <p className="text-warning">Add this project’s code folders above. Without them, agents can’t tell that their work belongs here.</p>}
      {mcp.sessions.length === 0 ? (
        <p className="text-muted-foreground">No agent has connected since DevLog started.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {mcp.sessions.map((session) => (
            <li key={session.id} className="flex items-center gap-3 px-4 py-3">
              <span className={`size-2 rounded-full ${session.active ? 'bg-success' : 'bg-input'}`} />
              <span className="min-w-0 flex-1 truncate">{session.client ? `${actorLabel(session.client.name)} ${session.client.version}` : 'Unknown agent'}</span>
              <span className="text-xs text-muted-foreground">{session.active ? 'Connected' : 'Idle'}, last seen {timeAgo(session.lastSeenAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Snippet({ text, label }: { text: string; label: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-muted py-2 pr-2 pl-4">
      <pre className="max-h-40 min-w-0 flex-1 overflow-y-auto py-1.5 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">{text}</pre>
      <CopyButton text={text} label={label} />
    </div>
  );
}

function DeleteProject() {
  const { project, refetchProjects } = useProject();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState('');

  const { saving, error, submit } = useSubmit(
    () => api.projects.remove(project.slug),
    ({ movedTo }) => {
      notify(`${project.name} was moved to ${movedTo}`);
      refetchProjects();
      navigate('/');
    }
  );

  return (
    <>
      <Button size="md" destructive onClick={() => setAsking(true)}>Delete {project.name}</Button>
      <Modal open={asking} title={`Delete ${project.name}?`} onClose={() => setAsking(false)}>
        <form onSubmit={submit} className="space-y-4 text-sm">
          <p className="leading-relaxed text-muted-foreground">
            The project’s folder moves to DevLog’s <span className="font-mono text-xs">trash</span> folder, so you can still get it back by hand. To confirm, type{' '}
            <span className="font-mono text-foreground">{project.slug}</span>.
          </p>
          <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Project slug" className={`${inputClass} font-mono`} />
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button onClick={() => setAsking(false)}>Cancel</Button>
            <Button type="submit" destructive loading={saving} disabled={typed !== project.slug}>Delete project</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
