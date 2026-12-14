/** Lines of text that haven't arrived yet. Fades in late, so a quick load never flashes it. */
export function TextSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div aria-label="Loading" className="animate-fade space-y-3 [animation-delay:200ms]">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-3.5 animate-pulse rounded bg-muted" style={{ width: `${[92, 100, 84, 61][i % 4]}%`, animationDelay: `${i * 90}ms` }} />
      ))}
    </div>
  );
}

export function LoadError({ message }: { message: string }) {
  return <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive">{message}</p>;
}
