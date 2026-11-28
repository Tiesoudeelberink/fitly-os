import { useState } from 'react'

/**
 * The edits a page has saved that its loader has not re-run for, keyed by record id: what a drawer or an
 * inline control wrote, merged over the loader's rows until a fresh read replaces them.
 *
 * `onSaved` is the shape a drawer's `onSaved` callback takes: it fires before the write, and again with
 * the old value if the write fails, so the row moves at once and moves back on failure.
 */
export function useOverrides<TPatch extends object>() {
  const [pending, setPending] = useState<Record<string, TPatch | undefined>>({})
  return {
    /** What is pending for one record, or undefined when nobody has touched it. */
    of: (recordId: string): TPatch | undefined => pending[recordId],
    onSaved: (recordId: string, patch: TPatch): void =>
      setPending(current => ({ ...current, [recordId]: { ...current[recordId], ...patch } })),
    /** Drops what is pending for one record, once a fresh read of it has replaced the row. */
    clear: (recordId: string): void => setPending(current => ({ ...current, [recordId]: undefined })),
  }
}
