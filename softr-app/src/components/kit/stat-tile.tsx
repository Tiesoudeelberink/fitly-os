import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader } from '#/components/ui/card.tsx'
import { Progress } from '#/components/ui/progress.tsx'
import { cn } from '#/lib/utils.ts'

/** The destructive colour as text, lifted in dark mode, where many themes make it too dark to read. */
const ALERT_TEXT =
  'text-destructive dark:text-[color:oklch(from_var(--destructive)_max(l,0.7)_max(c,0.12)_h)]'

/** One headline figure: its label, the value large, and a line under it on what it counts. */
export function StatTile({
  label,
  value,
  caption,
  icon: Icon,
  alert = false,
  progress,
  className,
}: {
  label: string
  value: ReactNode
  caption?: string
  icon?: LucideIcon
  /** True for a figure of something going wrong, shown in the destructive colour while it is there. */
  alert?: boolean
  /** A share, 0 to 1, drawn as a thin bar under the figure. */
  progress?: number
  className?: string
}) {
  return (
    <Card data-kit="stat-tile" size="sm" className={cn('h-full', className)}>
      <CardHeader>
        {/* Two lines are kept for the label, so a label that wraps leaves the figures on one line across the row. */}
        <div className="flex min-h-[2lh] items-start justify-between gap-2 text-sm">
          <p className="font-medium text-muted-foreground">{label}</p>
          {Icon === undefined ? null : (
            <Icon className="size-4 text-muted-foreground" />
          )}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p
          className={cn(
            'text-3xl font-semibold tracking-tight whitespace-nowrap tabular-nums',
            alert && ALERT_TEXT,
          )}
        >
          {value}
        </p>
        {progress === undefined ? null : (
          <Progress
            aria-label={label}
            value={Math.round(Math.min(1, Math.max(0, progress)) * 100)}
          />
        )}
        {caption === undefined ? null : (
          <p className="text-xs text-muted-foreground">{caption}</p>
        )}
      </CardContent>
    </Card>
  )
}
