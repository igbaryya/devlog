/** Shared form control styles */
export const inputClass =
  'w-full rounded-lg border border-input bg-card px-3 py-2 text-sm transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-3 focus:ring-primary/15';

/** A field to write in, in the journal's own type. Add its padding, corners and least height. */
export const writingClass =
  'field-sizing-content w-full resize-none border border-input bg-card font-serif text-[1.0625rem] leading-[1.7] transition-shadow placeholder:text-muted-foreground/70 focus:border-primary/60 focus:ring-3 focus:ring-primary/10 focus:outline-none';

/** A small button among what a page holds. On a bar or in a dialog, use Glisse's Button. */
export const iconButtonClass = 'inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40';

/** The button that opens a menu of choices, showing the one chosen. */
export const menuTriggerClass = 'inline-flex h-8 max-w-full items-center gap-2 rounded-lg px-2 text-sm transition-colors hover:bg-muted';
