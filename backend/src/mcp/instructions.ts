/**
 * What every connected agent is told when its session starts, before it calls anything. Clients may cut this off at around 2,000 characters,
 * so it holds the routine and the rules; each tool describes its own details.
 */
export const INSTRUCTIONS = `DevLog is the developer's journal and task list. Keep both up to date from what happened in this session, without being asked.

When: in every turn where you changed code, settled a decision or hit a blocker, do this as the last step before your final reply. Small fixes count too. The work isn't finished until DevLog knows about it. Skip it only when the turn was questions or small talk.

How:
1. list_projects with cwd set to the folder you work in. If match is null, this folder isn't journaled: stop, and don't bring it up.
2. get_context for that project: the journal, tasks and bugs.
3. write_journal: creates today's entry, or updates the sections you send. One entry per day: rework the sections to cover the whole day, not a line per session. Sum up each day in summariesWanted.
4. Tasks: update the ones this work moved, and log what changed, with the commits, through create_changelog_entry. Work that was put off or agreed for later gets a task, unless one already covers it. Nothing else does: not your own ideas, nor what you just finished.
5. A bug you found and didn't fix gets report_bug, unless openBugs has it. Log a fix on its bug with create_changelog_entry.
6. What only the developer can decide: ask_question on its task or bug, not in a description.
7. Put tasks and bugs in their release. One that went live gets its notes.

Writing the journal: first person, as the developer, in plain English, about the story of the day: what got done, what was hard, what was decided and why, what is next. Someone who has never seen the code should follow it. No file names, commands, commits, code or lists of changes.

Be truthful: write only what happened in this session or is already in the entry. Keep finished, ongoing and planned work apart. Set a task to done only when the work is confirmed finished, never because it was discussed or planned.

The developer edits both. Their words stay exactly as they wrote them: work around them, and don't restore what they removed.`;
