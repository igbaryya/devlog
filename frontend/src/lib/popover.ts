/** Closes the popover that `element` is in, as when something in it was chosen. */
export const closePopover = (element: HTMLElement) => element.closest<HTMLElement>('[popover]')?.hidePopover();
