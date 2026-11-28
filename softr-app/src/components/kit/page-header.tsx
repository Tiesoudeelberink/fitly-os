import type { ReactNode } from 'react'
import { cn } from '#/lib/utils.ts'

/**
 * The heading a page opens with, and the actions beside it: the Add button, a view toggle. One place
 * for the look of every page's header, so a page never spells the classes out itself.
 */
export function PageHeader({
  title,
  description,
  className,
  children,
}: {
  title: string
  /** One line under the title, on what this page shows. */
  description?: ReactNode
  className?: string
  /** The actions, right of the title. */
  children?: ReactNode
}) {
  return (
    <div
      data-kit="page-header"
      className={cn('flex flex-wrap items-end justify-between gap-3 pb-1', className)}
    >
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description === undefined ? null : (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}
