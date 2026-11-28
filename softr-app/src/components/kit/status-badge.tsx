import { Badge } from '#/components/ui/badge.tsx'
import { cn } from '#/lib/utils.ts'

/**
 * A status as every view shows it: a dot in the choice's own colour when the field schema recorded one,
 * over a low-alpha wash of the same colour, and a plain badge otherwise.
 *
 * The wash is the exact colour with a hex alpha appended rather than mixed through a colour space: mixing
 * collapsed every choice toward the same washed-out tone in testing, this does not. The card shows through
 * the wash, so the text takes the card's text colour, not the one made for the solid secondary.
 *
 * A long label shrinks to fit its row and ends in an ellipsis. The label has its own span because a flex
 * box, such as the badge, does not truncate its own text.
 */
export function StatusBadge({
  label,
  color,
  className,
}: {
  label: string
  color?: string | null
  className?: string
}) {
  return (
    <Badge
      data-kit="status-badge"
      variant="secondary"
      className={cn('min-w-0 shrink', color && 'text-foreground', className)}
      style={color ? { backgroundColor: `${color}1a` } : undefined}
    >
      {color && <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
      <span className="truncate">{label}</span>
    </Badge>
  )
}
