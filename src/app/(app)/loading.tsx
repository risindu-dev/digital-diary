export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="animate-pulse">
      <div className="h-12 w-64 rounded-lg bg-paper-deep" />
      <div className="mt-4 h-4 w-96 max-w-full rounded bg-paper-deep" />
      <div className="mt-10 h-14 rounded-[10px] bg-paper-deep" />
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div className="h-72 rounded-[var(--radius-panel)] bg-paper-deep" />
        <div className="h-72 rounded-[var(--radius-panel)] bg-paper-deep" />
      </div>
    </div>
  );
}
