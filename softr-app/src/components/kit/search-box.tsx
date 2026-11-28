import { useEffect, useRef, useState } from 'react'
import { SearchIcon } from 'lucide-react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '#/components/ui/input-group.tsx'
import { cn } from '#/lib/utils.ts'

/**
 * A list's search field. It holds what is typed and hands it on, trimmed, once typing pauses or Enter
 * is pressed. `value` is what the list searches on now; a change to it from elsewhere — Clear filters,
 * back and forward — resets the field without asking for that value again.
 */
export function SearchBox({
  value,
  onApply,
  placeholder,
  debounceMs = 300,
  className,
}: {
  value: string | undefined
  onApply: (value: string | undefined) => void
  placeholder: string
  debounceMs?: number
  className?: string
}) {
  const [text, setText] = useState(value ?? '')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // The last value this field itself asked for. A `value` equal to it is this field's own change landing,
  // which a newer keystroke may already be pending behind; any other came from outside and resets the field.
  const applied = useRef(value)

  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    if (value !== applied.current) {
      clearTimeout(timer.current)
      applied.current = value
      setText(value ?? '')
    }
  }, [value])

  function apply(raw: string) {
    const next = raw.trim() || undefined
    if (next === applied.current) return
    applied.current = next
    onApply(next)
  }

  return (
    <InputGroup data-kit="search-box" className={cn('w-full sm:w-64', className)}>
      <InputGroupInput
        type="search"
        value={text}
        placeholder={placeholder}
        onChange={(event) => {
          const next = event.currentTarget.value
          setText(next)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => apply(next), debounceMs)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          clearTimeout(timer.current)
          apply(event.currentTarget.value)
        }}
      />
      <InputGroupAddon align="inline-start">
        <SearchIcon aria-hidden />
      </InputGroupAddon>
    </InputGroup>
  )
}
