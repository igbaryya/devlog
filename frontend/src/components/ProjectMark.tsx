const SIZES = { sm: 'size-4.5 rounded-[5px] text-[10px]', md: 'size-7 rounded-lg text-[13px]' };

/** The project's initial on a tile, filled in for the one that is open. */
export function ProjectMark({ name, current, size = 'sm' }: { name: string; current: boolean; size?: keyof typeof SIZES }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center font-bold transition-colors ${SIZES[size]} ${current ? 'bg-fill text-white' : 'bg-primary/15 text-primary'}`}
    >
      {[...name][0]?.toUpperCase()}
    </span>
  );
}
