import type { ReactNode } from 'react'
import { Card, CardContent } from '#/components/ui/card.tsx'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '#/components/ui/empty.tsx'

/**
 * What a page shows in place of rows it has none of: a line naming what is missing, one on what to do,
 * and at most one action under them.
 */
export function EmptyState({
  title,
  description,
  className,
  children,
}: {
  title: string
  description?: string
  className?: string
  /** The one action, such as an Add button or a link back. */
  children?: ReactNode
}) {
  return (
    <Card data-kit="empty-state" className={className}>
      <CardContent>
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{title}</EmptyTitle>
            {description === undefined ? null : (
              <EmptyDescription>{description}</EmptyDescription>
            )}
          </EmptyHeader>
          {children === undefined ? null : (
            <EmptyContent>{children}</EmptyContent>
          )}
        </Empty>
      </CardContent>
    </Card>
  )
}
