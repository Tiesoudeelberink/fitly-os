import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from '#/components/ui/combobox.tsx'
import { InputGroupAddon } from '#/components/ui/input-group.tsx'
import { ChoiceDot } from '#/components/kit/choice-dot.tsx'

/** A choice, with the colour its data source gives it, when it has one. */
type Option = { id: string; label: string; color?: string | null }

/**
 * One of a fixed set of choices, picked from the same searchable menu a linked record uses. Typing
 * filters the choices by label. The value is the chosen id, or '' when none is chosen. Each choice
 * shows its colour, and the chosen one shows it at the start of the field.
 */
export function SelectInput({
  id,
  value,
  onChange,
  onBlur,
  options,
  clearable = true,
  placeholder = 'Choose…',
  disabled,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  options: ReadonlyArray<Option>
  /** Whether the choice can be cleared back to none. */
  clearable?: boolean
  placeholder?: string
  disabled?: boolean
  className?: string
  'aria-invalid'?: boolean
}) {
  const chosen = options.find(option => option.id === value) ?? null
  // The menu lines up with the whole field. The input alone starts after the colour dot.
  const anchor = useComboboxAnchor()
  return (
    <Combobox
      items={[...options]}
      value={chosen}
      disabled={disabled}
      itemToStringLabel={(option: Option) => option.label}
      isItemEqualToValue={(a: Option, b: Option) => a.id === b.id}
      onValueChange={(next: Option | null) => onChange(next?.id ?? '')}
    >
      {/* The input passes its props to the inner input, so the name sits on a wrapper. */}
      <div data-kit="select-input" ref={anchor} className={className}>
        <ComboboxInput id={id} disabled={disabled} aria-invalid={invalid} placeholder={placeholder} showClear={clearable && value !== ''} onBlur={onBlur}>
          {chosen === null ? null : (
            <InputGroupAddon align="inline-start">
              <ChoiceDot color={chosen.color} />
            </InputGroupAddon>
          )}
        </ComboboxInput>
      </div>
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>No matches</ComboboxEmpty>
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
