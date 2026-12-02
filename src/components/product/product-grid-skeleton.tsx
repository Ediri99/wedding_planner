/** Skeleton that keeps the grid's layout while content loads. */
export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 lg:gap-x-6" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <div className="aspect-[4/5] animate-pulse rounded-lg bg-beige" />
          <div className="h-5 w-2/3 rounded bg-beige" />
          <div className="h-4 w-1/3 rounded bg-beige" />
        </div>
      ))}
    </div>
  );
}
