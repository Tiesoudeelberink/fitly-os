import { Fragment } from 'react'
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from '#/components/ui/combobox.tsx'
import { ChoiceDot } from '#/components/kit/choice-dot.tsx'

/** A choice, with the colour its data source gives it, when it has one. */
type Option = { id: string; label: string; color?: string | null }

/** Several of a fixed set of choices, shown as chips with their colours. The value is the chosen ids. */
export function MultiSelectInput({
  id,
  value,
  onChange,
  onBlur,
  options,
  labels,
  disabled,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  value: string[]
  onChange: (value: string[]) => void
  onBlur?: () => void
  options: ReadonlyArray<Option>
  labels?: {
    /** Shown when no choice matches the typed text. */
    empty?: string
  }
  disabled?: boolean
  className?: string
  'aria-invalid'?: boolean
}) {
  const label = { empty: 'No matches', ...labels }
  const anchor = useComboboxAnchor()
  const selected = options.filter(option => value.includes(option.id))
  return (
    <Combobox
      multiple
      items={[...options]}
      value={selected}
      disabled={disabled}
      itemToStringLabel={(option: Option) => option.label}
      isItemEqualToValue={(a: Option, b: Option) => a.id === b.id}
      onValueChange={(next: Option[]) => onChange(next.map(option => option.id))}
    >
      <ComboboxChips data-kit="multi-select-input" ref={anchor} aria-invalid={invalid} className={className}>
        <ComboboxValue>
          {(chosen: Option[]) => (
            <Fragment>
              {chosen.map(option => (
                <ComboboxChip key={option.id}>
                  <ChoiceDot color={option.color} />
                  {option.label}
                </ComboboxChip>
              ))}
              <ComboboxChipsInput id={id} onBlur={onBlur} />
            </Fragment>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>{label.empty}</ComboboxEmpty>
        <ComboboxList>
          {(option: Option) => (
            <ComboboxItem key={option.id} value={option}>
              <ChoiceDot color={option.color} />
              {option.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
