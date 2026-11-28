import { initials } from '#/components/kit/initials.ts'
import { Avatar, AvatarFallback } from '#/components/ui/avatar.tsx'
import { cn } from '#/lib/utils.ts'

/**
 * A person by name, with their initials beside it, as a list shows an owner or an assignee. Compact,
 * the initials alone, the name as the tooltip: for a dense row.
 */
export function Person({
  name,
  compact = false,
  className,
}: {
  name: string
  compact?: boolean
  className?: string
}) {
  return (
    <span
      data-kit="person"
      className={cn('inline-flex min-w-0 items-center gap-2', className)}
      title={compact ? name : undefined}
    >
      <Avatar size="sm">
        <AvatarFallback>{initials(name)}</AvatarFallback>
      </Avatar>
      {compact ? null : <span className="truncate">{name}</span>}
    </span>
  )
}
