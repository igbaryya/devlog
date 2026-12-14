import { createTaskSchema } from '../schemas/tasks';
import { createProjectSchema } from '../schemas/projects';
import { saveEntry } from '../services/journal';
import { createProject } from '../services/projects';
import { createTask } from '../services/tasks';
import { saveWords } from '../services/words';
import { createStore, type Store } from '../storage/store';
import { uiActor } from '../utils/actor';
import { tempDataDir } from './helpers';

/** An invented recipe app, with enough days that a search has wrong answers to avoid. Today is 2026-12-14 in it. */
export const RECIPE_NOW = new Date(2026, 11, 14, 20);

const day = (overview: string, happened: string[], rest: { challenges?: string; decisions?: string; next?: string } = {}) =>
  [
    `## Overview\n\n${overview}`,
    `## What Happened\n\n${happened.map((text) => `- ${text}`).join('\n')}`,
    `## Challenges\n\n${rest.challenges ?? 'Nothing was in the way.'}`,
    `## Decisions & Discoveries\n\n${rest.decisions ?? 'No new decisions.'}`,
    `## Next Steps\n\n${rest.next ?? 'Carry on tomorrow.'}`,
  ].join('\n\n');

const ENTRIES: Record<string, string> = {
  '2026-09-03': day('The first day of the recipe app.', ['**Recipe pages.** A page shows the ingredients, the steps and one big photo.', 'The list of recipes loads on every page.']),
  '2026-09-21': day('I worked on accounts.', ['**The new sign-in.** People get a code by email and are in. Passwords are gone.', 'The old sign-in is dropped, after checking that nobody used it.'], {
    decisions: 'Codes instead of passwords, because most people forgot theirs.',
  }),
  '2026-10-05': day('A bad morning, then a calm afternoon.', ['**The app was down for an hour.** The disk of the server was full of old photos.', 'A nightly job now deletes photos nobody uses.'], {
    challenges: 'It took a while to see that the disk was the cause.',
  }),
  '2026-10-12': day('Version two went live.', ['**Shopping lists, live.** A list collects the ingredients of several recipes.', 'The release took ten minutes.'], {
    decisions: 'We go back to the old version with one command if something breaks.',
  }),
  '2026-10-20': day('Searching for recipes got faster.', ['**The recipe list was slow.** It asked for every photo at once. Now it asks for the ones on screen.', 'The list opens in under a second.']),
  '2026-11-02': day('The helper that plans a week of meals.', ['**The meal planner** suggests seven dinners and fills the shopping list.', 'The meal planner repeats itself: it suggested soup four times.'], {
    challenges: 'The meal planner is expensive to run, because it thinks about every recipe each time.',
  }),
  '2026-11-11': day('Payments, at last.', ['**Paying with PayPal.** The subscription can be paid with PayPal as well as by card.', 'A failed payment now sends one friendly email instead of three.']),
  '2026-11-18': day('More about money.', ['**Getting money back.** People can cancel within two weeks and are paid back in full.', 'Receipts are sent as a PDF.']),
  '2026-11-25': day('The app learned Hebrew and Arabic.', ['**Right to left.** Every screen is mirrored, and the steps of a recipe are numbered from the right.', 'The translations were checked by two friends.'], {
    next: 'Ask for approval of the Arabic texts.',
  }),
  '2026-12-01': day('The build server moved.', ['**The build server runs on the old laptop now.** A build takes four minutes instead of nine.', 'Two tests fail now and then, only there.'], {
    challenges: 'The laptop went to sleep during a build.',
  }),
  '2026-12-08': day('A quiet day with the cookbook.', ['**A printed cookbook.** Recipes can be printed as a book on Amazon, also for the Kindle.', 'PayPal changed its rules, so I read them again.']),
  '2026-12-13': day('Photos, all day.', ['**Photos are cut to size** when they are uploaded, and the page no longer jumps.', 'I tidied up the kitchen timer.']),
};

const TASKS = [
  { title: 'Let people share a shopping list', description: 'Two people in one home buy from the same list.\n\nStart with a link that can be taken back.', subtasks: ['Draw the screen', 'Invite by email'] },
  { title: 'Find out why the timer stops on iPhone', description: 'It stops when the phone locks.', status: 'in-progress' as const },
  { title: 'Order proof copies of the cookbook', subtasks: ['Check the Kindle version'] },
];

export async function recipeStore(): Promise<Store> {
  const store = createStore(tempDataDir());
  await createProject(store, createProjectSchema.parse({ name: 'Recipes', slug: 'recipes' }));
  for (const [date, content] of Object.entries(ENTRIES)) await saveEntry(store, 'recipes', date, { content, baseContent: '' }, uiActor);
  for (const task of TASKS) await createTask(store, 'recipes', createTaskSchema.parse(task), uiActor);
  await saveWords(store, 'recipes', { words: [['SousChef', 'meal planner'], ['Jenkins', 'build server']], baseWords: [] });
  return store;
}
