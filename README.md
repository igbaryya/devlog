# DevLog

A development journal and task list that your coding agents keep up to date. Each project gets one diary entry per day,
written in plain English, and a task board. Everything is a Markdown file on your machine.

Runs locally only. Both servers bind to `127.0.0.1`, and there is no login.

| Part | Stack | Port |
|---|---|---|
| Backend | Fastify 5 + TypeScript, zod, MCP SDK | 4200 |
| Frontend | React 19 + Vite 8 + Tailwind 4 + Glisse (glass) | 5193 (proxies `/api` to the backend) |

## Setup

```bash
npm run install:all
npm run dev
```

Open http://localhost:5193 and create a project. Give it its code folders: that is how an agent knows its work belongs
there. To change the port or where the files live, copy `backend/.env.example` to `backend/.env`.

## Scripts (root)

| Script | What it does |
|---|---|
| `npm run dev` | Backend (`tsx watch`) and frontend (Vite) together; either exiting stops both |
| `npm test` | Backend and frontend tests (vitest), against throwaway data folders |
| `npm run lint` | Backend typecheck and frontend ESLint |
| `npm run build` | Backend `tsc` and frontend production build |

## Connecting agents

DevLog has no model of its own. Agents you already work with connect over MCP and write from the context they have.
DevLog has to be running for them to write.

```bash
claude mcp add --transport http --scope user devlog http://127.0.0.1:4200/mcp
```

On connecting, an agent is told when to journal and how (`backend/src/mcp/instructions.ts`). It finds the project by the
folder it works in, reads the day so far and the open tasks, then updates both. Folders that belong to no project are
left alone.

### Hooks

The instructions alone aren't reliable: in test sessions with Claude Code, agents finished about half of them without
journaling. The hooks in **Settings → Agents** close that gap. Merge them into `~/.claude/settings.json`.

- DevLog hears about every file Claude Code edits, and every journal entry it writes.
- If a turn ends with changes in a project that aren't journaled, DevLog sends the agent back once to write them down.
  The agent then repeats its final reply.
- Claude Code ignores the hooks when DevLog isn't running.
- Files changed through shell commands aren't seen.

### Tools

| Tool | What it does |
|---|---|
| `list_projects` | Every project; with `cwd`, also which one is developed in that folder |
| `get_context` | Today's entry, the one before it, your check-in for today, open tasks, tasks finished in the last week, open bugs, the milestones not yet reached with their releases, the questions on each task and bug, and days that want a summary |
| `get_journal` / `write_journal` | Read a day's entry; create it, rework the sections that changed, or sum up a day you flagged |
| `search` | Passages in the journal, tasks and bugs, by what they are about |
| `list_tasks` / `get_task` | Tasks by status, priority or exact words; one task with its changelog and history |
| `create_task` / `update_task` / `delete_task` | Tasks, and the group each is in |
| `create_subtask` / `update_subtask` / `delete_subtask` | Subtasks |
| `list_bugs` / `get_bug` | Bugs by status, severity, tag or exact words; one bug with its changelog and history |
| `report_bug` / `update_bug` / `delete_bug` | Bugs an agent found and didn't fix, and how far each is |
| `create_changelog_entry` / `update_changelog_entry` / `delete_changelog_entry` | What changed for a task, or what fixed a bug, with its commits |
| `ask_question` / `update_question` / `delete_question` | Ask you what only you can decide, on its task or bug; pass on an answer you gave in the session |
| `list_milestones` / `get_milestone` | Milestones with their releases; one milestone with the tasks and bugs in each release, and its history |
| `create_milestone` / `update_milestone` / `delete_milestone` | Milestones, their goal, and the journal days attached to them |
| `create_release` / `update_release` / `delete_release` | Releases on the way to a milestone: version, window, status and release notes |

What DevLog enforces, whatever the agent does:

- **One entry per day.** A second one is refused; the agent has to update the first.
- **A quote for every day.** A new entry needs one: a short line of the agent's own, shown on the overview. It is kept as `quote`
  in the entry's frontmatter, and an agent may replace it.
- **No code in the journal.** Code blocks are refused.
- **Done needs a reason.** Setting a task to done takes a note on what confirmed it, which goes into the task's history. So does
  setting a bug to verified or won't fix, and setting a release to live: the note says what confirmed it is in production.
- **No duplicate tasks or bugs.** A title that already exists is refused unless the agent says it is meant.

## Your edits

You can edit anything, in the portal or in a text editor.

- **In the journal:** DevLog remembers which passages an agent wrote. Every other passage is yours, and an agent's update
  is refused unless it keeps yours word for word. It also can't bring back a passage you removed.
- **In tasks and bugs:** an agent has to have read the current title and description before it can change them.
- **In a changelog:** an agent can't change or delete an entry you wrote. One of its own that you edit becomes yours.
- **In questions:** an answer you gave is yours, and an answered question is a decision: an agent can't reword or delete it.
- **At the same time:** if an agent writes while you are editing the same entry, your save merges the two versions by
  passage. If you both changed the same task description, the portal tells you and keeps what you typed.

## Long days

Some days grow too long to read. **Flag for summary** on that day asks for a short version. The next agent that works on the
project sees the flag and writes it, in 150 words or so.

- The day then opens with the summary, and so does the overview. **Read the full day** shows the entry, which stays as it was.
  Search still covers all of it.
- When the entry changes after that, the portal says so, and the next agent brings the summary up to date.
- **Print** takes what is open, so only the summary until you open the full day. **Email** always has the full entry, after the
  summary.
- **×** removes the summary and the flag.

Both are in the entry's frontmatter, as `summarize` and `summary`.

## Print and email

Both are above the open day in the **Journal**.

- **Print** lays the day out for paper, in light whatever the theme: the project and the date, the quote of the day, and each
  section with its heading beside it. Saved as a PDF, it is named after the project and the day.
- **Email** shows the message as it will look: the entry in the journal's type, with nothing around it. **Copy and open a draft** copies it and opens a draft in your own mail app with
  the subject filled in, such as `Shop | Daily status - Thursday, January 15, 2026`. Paste the message there with ⌘V: a link
  that opens a draft can't carry formatting. A mail app without formatting gets plain text. DevLog sends nothing itself.

## Groups

A task is in one group, such as a feature or a release, and in **Untitled** until it gets one. You or an agent can put it in
another; a name that isn't there yet makes a new group.

- **List** shows the tasks indented under their groups. Click a group's name to change it for all its tasks. Naming **Untitled**
  does the same, and the name of another group joins the two. A line along a group's header is drawn like a milestone's road:
  green as far as its tasks are done, green into amber for the work under way, and dashed for the rest. The header says how much
  is left, counting the tasks a search or filter hides too.
- **Board** shows the group on each card, except for Untitled.
- A group exists as long as a task is in it. `Search` and `search` are the same group.

## Changelog

Every task has a changelog: what is different now, and the commits it is in. Agents add to it as they work, and you can with
**Add change** in the task.

The **Changelog** page shows every change in the project with the task it was made for, **By day** or **By task**. Its search
finds changes by their text, a commit, or their task, and a task opens beside the list.

| A commit | In the portal |
|---|---|
| `a1b2c3d` | The hash |
| `web@a1b2c3d` | The repository and the hash, for work that spans several |
| `acme/web@a1b2c3d` | The same, and it opens on GitHub |
| A GitHub commit link | Becomes `acme/web@a1b2c3d` |

An entry can have several commits, or none. DevLog checks how a commit is written, not whether it exists.

## Bugs

The **Bugs** page lists the project's bugs by status, the worst first, and one opens beside the list as a task does. ⌘N reports
a bug and ⌘F goes to the search.

| Status | Means |
|---|---|
| Open | Reported, nobody is on it |
| In progress | Being fixed |
| Fixed | The fix is in and waits for your check |
| Verified | Someone confirmed it works |
| Won't fix | It stays as it is |

- **Agents report what they find.** A bug an agent comes across and doesn't fix, it reports, unless it is already open. A fix
  goes into the bug's changelog with its commits.
- **A bug can name the task it belongs to**, and opens it from there.
- **Tags** are free words to filter by, such as `checkout`, `safari` or `regression`: up to 10 a bug, in lowercase. You add
  them in the bug, agents as they report or update it. A tag on a row shows only the bugs that have it, and **Filter** has
  them all. In `bugs.md` they are the bug's `tags`.
- IDs are the project's slug and a number: `bug_shop-1`. The sidebar counts the bugs still open or being fixed.

## Milestones

The **Milestones** page is where the work is going. A milestone has a **goal**, how things are once it is reached, and the
**releases** that get there: stops on a road that ends at the goal. ⌘N adds a milestone, or a release on a milestone's page.

| Release status | Means |
|---|---|
| Planned | Still ahead |
| In progress | Being built; the road marks it **Now** |
| Live | In production, since the day it went live |

- **A release** has a title, the version it is called in production (`v2.4.0`), a window from its start to its end, and its
  notes. Its card says how it stands against the window: days left, days late, or live since when.
- **Tasks and bugs go in a release** through their `release`: in their panel, in the release's panel, or by an agent with
  `update_task` / `update_bug`. Each is in one release at most. The release's panel can also add a new task to it.
- **Release notes** are Markdown. While a release has none, **Draft from the changelog** writes a first draft from what its
  finished tasks and fixed bugs changed, to edit from there.
- **A milestone is reached** once every release is live. Its window is the one its releases span together.
- **Journal days are attached on purpose**, the days that tell how it went. The milestone offers the days written while it
  was under way.
- **Deleting a release** takes its tasks and bugs out of it; deleting a milestone deletes its releases too. The tasks and bugs
  stay, and so does the history.
- IDs are the project's slug and a number: `ms_shop-1` for a milestone, `rel_shop-3` for a release.

## Questions

An agent that needs you to decide something asks it on the task or bug, not in the description, with the options it weighed
and the one it would pick. An open question has no options.

- **The task or bug panel** has the questions at the top, one at a time with **Back** and **Next**, from the first that waits.
  Choose an option, add a line if you like, or write your own answer. ⌘Enter sends it and goes on to the next question that
  waits. The pen changes an answer, **×** deletes a question.
- **Rows, cards and the sidebar** count the questions that wait for you.
- **Needs you**, in the notifications behind the bell at the end of every page's bar, lists what waits for you: the
  questions, then the tasks in review and the bugs whose fix you should check. The bell counts them. A question opens its
  task or bug at that question.
- **An answer you gave in the session** is passed on by the agent. It is yours, marked "via Claude Code", and you can change it.
- The next agent reads the answers in `get_context`, and the history keeps who asked, who answered, and what.

## Search

⌘K (Ctrl+K) searches the open project from any page, and opens a day at the passage it found.

The **Tasks**, **Bugs** and **Changelog** pages have a search of their own. On Tasks, ⌘F goes to it and ⌘N opens a new task. A browser's
tab keeps ⌘N for a new window, so that one needs DevLog in a window of its own. In Chrome: **Cast, save and share → Install
page as app**.

| You type | It finds |
|---|---|
| `releases` | release, released, releasing |
| `login` | "sign-in", and other words developers use for the same thing (`backend/src/services/relatedWords.ts`) |
| `jenkins` | "the build server", if the project says they are the same |
| `kindel` | "Kindle", when nothing says "kindel"; it tells you so |
| `paypal last week` | Only that week. Also `yesterday`, `november`, `3 dec`, `last 7 days`, `2026-12-03` |
| `"build server"` | Exactly these words |
| `SHO-001` | That task, and where it is mentioned |
| `bug_shop-1` | That bug |
| `a1b2c3d` | The task or bug whose changelog has that commit. The start of a hash is enough; more of it than the changelog has finds nothing |

Each bullet, paragraph, task title, subtask and changelog entry is scored on its own, with BM25. Days, tasks and bugs that
have all your words come first. When none has them all, the closest ones show what they lack.

**Your own names.** The journal is in plain English, so it says "the build server" where you would look for Jenkins. The
list of such names is in **Settings → Search words**. Agents add to it as they write, only for wordings that are really in
the entry, and never a pair you took out.

## Check-ins

The overview greets you, shows the time, and asks one question at a time. Your answers are yours: agents read today's in
`get_context`, and have no tool to write one.

| When | What it asks |
|---|---|
| 5:00 to 17:00 | What's the plan for today? It can start from the next steps of the latest entry. |
| From 17:00 | How was your dev day? Your plan and the tasks finished today are beside it. Rate the day from rough to great, and add words if you like. |

- Once answered, the overview shows the answer, and the pen changes it. **Done for today?** under the plan looks back early.
- **×** puts a question off for that day, in this browser.
- **How the days felt** shows the ratings of the last two weeks, once there is one.
- **An earlier day**: the arrows and the calendar above the check-in, or a day in **How the days felt**, show that day in its
  place: how it went, the plan beside what got done, and its journal entry. The calendar marks the days with an entry or a
  check-in. An earlier day can be read here, not changed, and the address keeps it (`?day=2026-12-15`).

The hours are at the top of `frontend/src/lib/checkIn.ts`.

## Memories

Now and then the overview looks back at earlier work, in the journal's own words. Most of the time there is no memory, so
that one is worth reading when it comes.

| When | What it shows |
|---|---|
| The first day of a week, until 18:00 | Last week, one sentence a day: each entry's opening |
| Every evening from 18:00 | The Overview of the same day years, 6 months, 3 months or a month ago; the furthest one that has an entry |

The day a week starts follows your machine's region. **×** hides the memory you see, not the next one. The times are at the
top of `backend/src/services/memories.ts`.

## Files

```
projects/
  shop/
    project.md              name, description, code folders, names for search
    journal/2026-01-15.md   one file per day
    check-ins/2026-01-15.md your plan for the day, how it went, and how satisfied you were
    tasks/tasks.md          every task with its questions and changelog, in board order
    tasks/history.md        what changed, when, and who did it
    bugs/bugs.md            every bug with its questions and changelog
    bugs/history.md         the same for bugs
    milestones/milestones.md  every milestone with its goal, then its releases with their notes, in planned order
    milestones/history.md     the same for milestones and releases
trash/                      deleted projects; move a folder back to restore it
```

- Each file is Markdown with YAML frontmatter. Open pages follow changes to the files as they happen.
- `projects/` and `trash/` are in `.gitignore`, so your journals stay out of this repository. Remove those two lines to
  version them.
- Task IDs start with the first three letters of the project's slug (`shop` → `SHO-001`), and a number is never used
  twice. Projects whose slugs start alike share a prefix, so an ID is only unique within its project.

## Access

Anything on this machine can use the API. Other websites open in your browser can't: requests must go to a loopback host,
a browser request must come from a localhost page, and every write needs the `x-devlog: 1` header (MCP requests need a
JSON body instead), which a cross-site page can't send.

## License

MIT — see [LICENSE](./LICENSE).
