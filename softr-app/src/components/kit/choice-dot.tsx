import { cn } from '#/lib/utils.ts'

/** A choice's colour as a small dot. */
export function ChoiceDot({
  color,
  className,
}: {
  color?: string | null
  className?: string
}) {
  return (
    <span
      data-kit="choice-dot"
      aria-hidden
      className={cn('size-2 shrink-0 rounded-full', className)}
      style={{ backgroundColor: color ?? 'var(--muted-foreground)' }}
    />
  )
}
