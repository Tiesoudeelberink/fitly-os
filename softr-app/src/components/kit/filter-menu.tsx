import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import { ChevronDown } from 'lucide-react'
import { ChoicePopup } from '#/components/kit/choice-popup.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Combobox } from '#/components/ui/combobox.tsx'
import { cn } from '#/lib/utils.ts'

type Option = { id: string; label: string }

/**
 * One filter of a list's toolbar: a menu of choices, any number of them checked. The trigger reads as
 * "Any <name>" with nothing checked, as the one label with one and as a count past that, and it is
 * filled rather than outlined while it narrows the list.
 */
export function FilterMenu({
  name,
  options,
  selected,
  onChange,
  className,
}: {
  name: string
  options: ReadonlyArray<Option>
  selected: string[]
  onChange: (ids: string[]) => void
  className?: string
}) {
  const picked = options.filter((option) => selected.includes(option.id))
  const first = picked[0]
  const text =
    first === undefined
      ? `${name}: alle`
      : picked.length === 1
        ? first.label
        : `${name} · ${picked.length}`
  return (
    <Combobox
      multiple
      items={[...options]}
      value={picked}
      itemToStringLabel={(option: Option) => option.label}
      isItemEqualToValue={(a: Option, b: Option) => a.id === b.id}
      onValueChange={(next: Option[]) =>
        onChange(next.map((option) => option.id))
      }
    >
      <ComboboxPrimitive.Trigger
        render={
          <Button
            data-kit="filter-menu"
            variant={first === undefined ? 'outline' : 'secondary'}
            className={cn('max-w-56', className)}
          />
        }
      >
        {/* Grows, so the label stays at the start and the chevron at the end when the page sets a width. */}
        <span className="grow truncate text-left">{text}</span>
        <ChevronDown className="text-muted-foreground" />
      </ComboboxPrimitive.Trigger>
      <ChoicePopup />
    </Combobox>
  )
}
