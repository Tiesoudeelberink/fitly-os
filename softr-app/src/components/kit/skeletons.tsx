import { Skeleton } from '#/components/ui/skeleton.tsx'
import { cn } from '#/lib/utils.ts'

/**
 * What a page shows while its loader runs: the shape of what is coming, in pulses. One per layout, so a
 * list, a record and a board each wait in their own outline.
 */

/** A page heading and a run of rows: as a table (one frame), as cards, or as a grid of tiles. */
export function ListSkeleton({
  shape = 'table',
  rows = 4,
  className,
}: {
  shape?: 'table' | 'cards' | 'grid'
  rows?: number
  className?: string
}) {
  const items = Array.from({ length: rows }, (_, index) => index)
  return (
    <div data-kit="list-skeleton" className={cn('space-y-4', className)}>
      <Skeleton className="h-8 w-32" />
      {shape === 'table' ? (
        <div className="overflow-hidden rounded-md border">
          {items.map((row) => (
            <Skeleton
              key={row}
              className="h-12 rounded-none border-b last:border-0"
            />
          ))}
        </div>
      ) : shape === 'cards' ? (
        <div className="space-y-2">
          {items.map((row) => (
            <Skeleton key={row} className="h-16" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((row) => (
            <Skeleton key={row} className="h-24" />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * A record's bar of buttons, its header — an image beside a title and two lines — and a grid of label and
 * value pairs under it.
 */
export function RecordSkeleton({
  fields = 8,
  className,
}: {
  fields?: number
  className?: string
}) {
  return (
    <div data-kit="record-skeleton" className={cn('space-y-6', className)}>
      <div className="flex min-h-10 items-center justify-end gap-2 border-b">
        <Skeleton className="h-8 w-14" />
        <Skeleton className="size-8" />
      </div>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        <Skeleton className="aspect-[4/3] w-full shrink-0 sm:w-1/3" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: fields }, (_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-32" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** A board's columns, each a heading over two cards. */
export function BoardSkeleton({
  columns,
  className,
}: {
  columns: ReadonlyArray<{ id: string }>
  className?: string
}) {
  return (
    <div data-kit="board-skeleton" className={cn('space-y-4', className)}>
      <Skeleton className="h-8 w-32" />
      <div className="flex gap-4 overflow-x-auto pb-2">
        {columns.map((column) => (
          <div
            key={column.id}
            className="w-72 shrink-0 space-y-2 rounded-xl bg-muted/50 p-3 ring-1 ring-border dark:bg-muted/30"
          >
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ))}
      </div>
    </div>
  )
}
