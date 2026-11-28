import type { ReactNode } from 'react'
import {
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '#/components/ui/combobox.tsx'

/**
 * The open list of a choice picker, inside a `Combobox` root that holds the choices.
 *
 * The search field is always there, also for a short list. The arrow keys move through the list only
 * from the combobox's input, so without it the list has no keyboard navigation.
 */
export function ChoicePopup<T extends { id: string; label: string }>({
  children = (item) => <span className="truncate">{item.label}</span>,
}: {
  /** One choice's content. Put its label in a `truncate` span. */
  children?: (item: T) => ReactNode
}) {
  return (
    <ComboboxContent
      data-kit="choice-popup"
      className="w-max max-w-[min(--spacing(72),var(--available-width))]"
    >
      <ComboboxInput
        showTrigger={false}
        placeholder="Search"
        // The popup is as wide as the choices it shows. Search hides choices, so the width is kept from
        // the first keystroke on. Without this, the popup and the field move on each keystroke.
        onChange={(event) => {
          const popup = event.currentTarget.closest<HTMLElement>(
            '[data-kit=choice-popup]',
          )
          if (popup !== null) popup.style.width ||= getComputedStyle(popup).width
        }}
      />
      <ComboboxEmpty>No matches</ComboboxEmpty>
      <ComboboxList>
        {(item: T) => (
          <ComboboxItem key={item.id} value={item} title={item.label}>
            {children(item)}
          </ComboboxItem>
        )}
      </ComboboxList>
    </ComboboxContent>
  )
}
