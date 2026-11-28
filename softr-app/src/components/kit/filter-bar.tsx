import type { ReactNode } from 'react'
import { Button } from '#/components/ui/button.tsx'
import { cn } from '#/lib/utils.ts'

/**
 * The row of filters over a list: the search box, a menu per filter, and Clear once any of them is set.
 * The page owns each filter and the search param it writes; this holds the row they sit in.
 */
export function FilterBar({
  filtering,
  onClear,
  className,
  children,
}: {
  /** True while a search or a filter is on, which shows Clear. */
  filtering: boolean
  onClear: () => void
  className?: string
  children: ReactNode
}) {
  return (
    <div data-kit="filter-bar" className={cn('flex flex-wrap items-center gap-2 empty:hidden', className)}>
      {children}
      {filtering ? (
        <Button variant="ghost" onClick={onClear}>
          Clear
        </Button>
      ) : null}
    </div>
  )
}
