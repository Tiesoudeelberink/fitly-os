import { useState } from 'react'
import type { ReactNode } from 'react'
import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import { format, parseISO } from 'date-fns'
import { CalendarIcon, ChevronDown } from 'lucide-react'
import { FormattedDate } from '@softr/sdk'
import { cn } from '#/lib/utils.ts'
import { ChoiceDot } from '#/components/kit/choice-dot.tsx'
import { ChoicePopup } from '#/components/kit/choice-popup.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Calendar } from '#/components/ui/calendar.tsx'
import { Combobox } from '#/components/ui/combobox.tsx'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover.tsx'

/** One choice or linked row as the page loads them: its id, its label and, for a choice, its colour. */
export type Choice = { id: string; label: string; color?: string | null }

const NONE = '__none'

/**
 * One compact picker in a row of them, as a quick-capture form sets a status, a type or a person: a
 * choice shown with its colour, or an icon while nothing is picked, and None as the first item for a
 * field that allows it.
 */
export function PillSelect({
  label,
  value,
  choices,
  noneLabel,
  icon,
  disabled,
  size = 'sm',
  className,
  onChange,
}: {
  label: string
  value: string | null
  choices: Choice[]
  /** Shown while nothing is picked, and offered as the first item; left out, a choice is required. */
  noneLabel?: string
  icon?: ReactNode
  disabled?: boolean
  /** `xs` is the `xs` button's size, for a dense row such as a drawer's header. */
  size?: 'sm' | 'xs'
  className?: string
  onChange: (next: Choice | null) => void
}) {
  const current = choices.find((choice) => choice.id === value) ?? null
  const none: Choice = { id: NONE, label: noneLabel ?? '' }
  const items = noneLabel === undefined ? choices : [none, ...choices]
  return (
    <Combobox
      items={items}
      value={current ?? (noneLabel === undefined ? null : none)}
      disabled={disabled}
      itemToStringLabel={(item: Choice) => item.label}
      isItemEqualToValue={(a: Choice, b: Choice) => a.id === b.id}
      onValueChange={(next: Choice | null) => {
        const picked = next === null || next.id === NONE ? null : next
        if ((picked?.id ?? null) === (current?.id ?? null)) return
        onChange(picked)
      }}
    >
      <ComboboxPrimitive.Trigger
        aria-label={label}
        render={
          <Button
            data-kit="pill-select"
            variant="outline"
            size={size}
            className={cn(
              current === null && 'text-muted-foreground',
              className,
            )}
          />
        }
      >
        {current?.color ? <ChoiceDot color={current.color} /> : icon}
        {/* A picked value is blank until the choices arrive, as its label comes from them. */}
        <span className="truncate">
          {current?.label ?? (value === null ? noneLabel : null)}
        </span>
        <ChevronDown className="text-muted-foreground" />
      </ComboboxPrimitive.Trigger>
      <ChoicePopup<Choice>>
        {(item) => (
          <>
            {/* A choice shows its colour, as in the trigger. A linked row has none. */}
            {item.color ? <ChoiceDot color={item.color} /> : null}
            <span
              className={cn(
                'truncate',
                item.id === NONE && 'text-muted-foreground',
              )}
            >
              {item.label}
            </span>
          </>
        )}
      </ChoicePopup>
    </Combobox>
  )
}

/** A calendar day ('yyyy-MM-dd') as a pill, opening a calendar; the label while empty. */
export function PillDate({
  label,
  value,
  onChange,
  className,
}: {
  label: string
  value: string | null
  onChange: (next: string | null) => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const selected = value === null ? undefined : parseISO(value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            data-kit="pill-date"
            type="button"
            variant="outline"
            size="sm"
            aria-label={label}
            className={cn(value === null && 'text-muted-foreground', className)}
          />
        }
      >
        <CalendarIcon className="size-3.5" />
        {value === null ? label : <FormattedDate value={value} dateStyle="medium" />}
      </PopoverTrigger>
      <PopoverContent className="w-auto" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(day) => {
            onChange(day === undefined ? null : format(day, 'yyyy-MM-dd'))
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
