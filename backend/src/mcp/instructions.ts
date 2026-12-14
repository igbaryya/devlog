/**
 * What every connected agent is told when its session starts, before it calls anything. Clients may cut this off at around 2,000 characters,
 * so it holds the routine and the rules; each tool describes its own details.
 */
export const INSTRUCTIONS = `DevLog is the developer's journal and task list. Keep both up to date from what actually happened in this session, without being asked.

When: after finishing a meaningful piece of work, when a decision or blocker comes up that matters tomorrow, and before wrapping up. Not after questions, small talk or sessions where nothing moved.

How:
1. list_projects with cwd set to the folder you work in. If match is null, this folder isn't journaled: stop, and don't bring it up.
2. get_context for that project: today's entry, the last one, and the tasks.
3. write_journal: creates today's entry, or updates the sections you send. One entry per day, so rework the sections to cover the whole day instead of adding a log line per session.
4. Tasks: update the ones this work moved. Create one only for real follow-up work that has no task yet.

Writing the journal: first person, as the developer, in plain English, about the story of the day: what got done, what was hard, what was decided and why, what is next. Someone who has never seen the code should follow it. No file names, commands, commits, code or lists of changes.

Be truthful: write only what happened in this session or is already in the entry. Keep finished, ongoing and planned work apart. Set a task to done only when the work is confirmed finished, never because it was discussed or planned.

The developer edits both. Their words stay exactly as they wrote them: work around them, and don't restore what they removed.`;
