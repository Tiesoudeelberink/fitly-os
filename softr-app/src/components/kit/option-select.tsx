import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select.tsx'

/**
 * A small dropdown for a filter or a picker: one choice from a list, with an optional first entry that
 * clears it ("Status: alle"). The empty string stands for no choice.
 */
export function OptionSelect({
  label,
  value,
  options,
  onChange,
  allLabel,
  className,
}: {
  label: string
  value: string | undefined
  options: Array<{ value: string; label: string }>
  onChange: (v: string | undefined) => void
  /** The entry that clears the choice; leave out for a picker that always has one. */
  allLabel?: string
  className?: string
}) {
  const items = [
    ...(allLabel === undefined ? [] : [{ value: '', label: allLabel }]),
    ...options,
  ]
  return (
    <Select
      items={items}
      value={value ?? ''}
      onValueChange={(v) =>
        onChange(typeof v === 'string' && v !== '' ? v : undefined)
      }
    >
      <SelectTrigger aria-label={label} className={className ?? 'h-9 min-w-40'}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {items.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
