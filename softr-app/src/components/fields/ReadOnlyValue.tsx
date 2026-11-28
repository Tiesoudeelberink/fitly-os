import { FormattedDate } from '@softr/sdk'
import { Lock } from 'lucide-react'
import { cn } from '#/lib/utils.ts'

/**
 * A field the form shows but never writes: a formula, a lookup, a system field. The value arrives in
 * whatever shape its field reads as, so this reads the common ones and stringifies the rest. A date
 * field names its `format`, so a stamp reads as the app formats dates and not as the raw ISO string:
 * a day alone, or an instant with its time.
 *
 * In a form's field the stylesheet outlines it and shows the lock. Elsewhere it reads as plain text.
 */
export function ReadOnlyValue({
  value,
  format,
  className,
}: {
  value: unknown
  format?: 'date' | 'dateTime'
  className?: string
}) {
  const text = display(value)
  return (
    <p data-kit="read-only-value" className={cn('flex min-h-9 items-start gap-2 py-2 text-sm text-muted-foreground', className)}>
      <span className="min-w-0 flex-1">
        {format !== undefined && (typeof value === 'number' || (typeof value === 'string' && value !== '')) ? (
          <FormattedDate value={value} time={format === 'dateTime'} dateStyle="medium" />
        ) : text === '' ? (
          '—'
        ) : (
          text
        )}
      </span>
      <Lock aria-hidden className="mt-0.5 hidden size-3.5 shrink-0 text-muted-foreground" />
    </p>
  )
}

function display(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) return value.map(display).filter(Boolean).join(', ')
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'object') {
    if ('label' in value && typeof value.label === 'string') return value.label
    if ('name' in value && typeof value.name === 'string') return value.name
    if ('filename' in value && typeof value.filename === 'string') return value.filename
    return JSON.stringify(value)
  }
  return String(value)
}
