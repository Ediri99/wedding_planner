/** Generic loading state that keeps the page's rough layout. */
export function PageSkeleton() {
  return (
    <div className="container-page py-10 lg:py-16" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="h-4 w-48 rounded bg-beige" />
      <div className="mt-6 h-12 w-2/3 max-w-xl animate-pulse rounded bg-beige" />
      <div className="mt-10 grid gap-6 lg:grid-cols-12">
        <div className="aspect-[4/5] animate-pulse rounded-lg bg-beige lg:col-span-7" />
        <div className="flex flex-col gap-4 lg:col-span-5">
          <div className="h-6 w-1/2 rounded bg-beige" />
          <div className="h-24 rounded bg-beige" />
          <div className="h-12 rounded bg-beige" />
        </div>
      </div>
    </div>
  );
}
