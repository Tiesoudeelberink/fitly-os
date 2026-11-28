import type { ReactNode } from 'react'
import { cn } from '#/lib/utils.ts'

/**
 * The grid a record's fields read in: a label over each value.
 *
 * With `container`, the columns follow the width of the nearest `@container`, not the window's. That fits
 * a grid in a pane beside something else: a narrow pane gets fewer columns than the window would.
 */
export function DetailList({
  columns = 4,
  container = false,
  className,
  children,
}: {
  columns?: 1 | 2 | 4
  container?: boolean
  className?: string
  children: ReactNode
}) {
  // Whole class names, for Tailwind to find them.
  const wider =
    columns === 1
      ? ''
      : columns === 2
        ? container ? '@md:grid-cols-2' : 'sm:grid-cols-2'
        : container ? '@md:grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-4'
  return (
    <dl data-kit="detail-list" className={cn('grid grid-cols-1 gap-6', wider, className)}>
      {children}
    </dl>
  )
}

/** One field as it reads: its label small above, its value below. `wide` takes the whole row. */
export function Detail({
  label,
  wide = false,
  className,
  children,
}: {
  label: string
  wide?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div
      data-kit="detail"
      className={cn('min-w-0 space-y-1', wide && 'col-span-full', className)}
    >
      <dt className="text-sm text-muted-foreground">{label}</dt>
      {children}
    </div>
  )
}
