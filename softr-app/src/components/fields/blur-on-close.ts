import { useEffect, useEffectEvent, useRef, useState } from 'react'

/**
 * Calls `onBlur` once a picker's popover has closed, after the render that shows the value it set. A
 * drawer saves on blur, and a save in the same click as the change would read the old value.
 *
 * It returns a function that does the same for a change made outside the popover, such as a clear
 * button in the field: call it right after `onChange`.
 */
export function useBlurOnClose(open: boolean, onBlur: (() => void) | undefined): () => void {
  const blur = useEffectEvent(() => onBlur?.())
  const wasOpen = useRef(false)
  const [asked, setAsked] = useState(0)
  useEffect(() => {
    if (wasOpen.current && !open) blur()
    wasOpen.current = open
  }, [open])
  useEffect(() => {
    if (asked > 0) blur()
  }, [asked])
  return () => setAsked(count => count + 1)
}
