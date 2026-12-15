/** `folded` leaves only the mark, where it was. */
export function Logo({ folded = false }: { folded?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <img src="/logo.svg" alt="" className="logo-mark size-6" />
      <span className={`text-[15px] font-semibold tracking-tight transition-opacity ${folded ? 'opacity-0' : ''}`}>DevLog</span>
    </span>
  );
}
