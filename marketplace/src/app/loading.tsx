export default function Loading() {
  return (
    <div className="container-page space-y-5 pt-8" role="status" aria-label="Carregando">
      <span className="sr-only">Carregando…</span>
      <div className="h-9 w-56 animate-pulse rounded-full bg-line" />
      <div className="h-12 animate-pulse rounded-full bg-white" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="card h-44 animate-pulse" />)}
      </div>
    </div>
  );
}
