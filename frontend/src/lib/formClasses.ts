/** Shared form control styles */
export const inputClass =
  'w-full rounded-lg border border-input bg-card px-3 py-2 text-sm transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-3 focus:ring-primary/15';

const button = 'inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors disabled:opacity-50';

export const buttonClass = {
  primary: `${button} bg-primary text-primary-foreground hover:bg-primary/90`,
  quiet: `${button} border border-border bg-card hover:bg-muted`,
  ghost: `${button} text-muted-foreground hover:bg-muted hover:text-foreground`,
  danger: `${button} border border-destructive/30 text-destructive hover:bg-destructive/10`,
};

export const iconButtonClass = 'inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40';
