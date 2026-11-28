import { useEffect, useEffectEvent, useState } from 'react'
import type { ReactNode } from 'react'
import { Drawer as DrawerPrimitive } from '@base-ui/react/drawer'
import { DrawerCloseButton } from '#/components/kit/drawer-close.tsx'
import {
  DrawerNotFound,
  DrawerReadFailed,
} from '#/components/kit/drawer-not-found.tsx'
import type { DrawerReadFailedLabels } from '#/components/kit/drawer-not-found.tsx'
import { Drawer, DrawerContent } from '#/components/ui/drawer.tsx'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { useIsMobile } from '#/hooks/use-mobile.ts'

/**
 * The frame every record drawer shares: a sheet over the page that the visitor resizes by its left
 * edge, a skeleton while the record is read, the not-found state when its id names no record, and a
 * retry when the read failed. The drawer gives it the record and draws the fields.
 *
 * On a phone it is a bottom drawer instead, swiped down to close.
 */

/** One key for every drawer in the app, so they all open at the width the visitor last chose. */
const WIDTH_KEY = 'record-drawer-width'

export function RecordSheet<T>({
  record,
  loading = false,
  failed = false,
  onRetry,
  readFailedLabels,
  noun,
  open,
  onOpenChange,
  children,
}: {
  /** The record to show; null when the id matches no row. */
  record: T | null
  /** True while a record opened by id is still being read, before it is known to exist. */
  loading?: boolean
  /** True when the read of a record opened by id did not complete. */
  failed?: boolean
  /** Reads the record again after a failed read. */
  onRetry?: () => void
  /** The words of the failed-read state, for an app in another language. */
  readFailedLabels?: DrawerReadFailedLabels
  /** The record's kind, lower case: "deal", "contact". */
  noun: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The drawer's fields, drawn once the record is known. */
  children: (record: T) => ReactNode
}) {
  const isMobile = useIsMobile()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  /**
   * Whether the frame is the phone's bottom drawer. Swapping it for the side sheet remounts the fields
   * and drops what the visitor is typing, as when a phone turns sideways. So it follows the screen only
   * while closed, or once when first read: the hook answers false until it runs in the browser.
   */
  const [phone, setPhone] = useState<boolean | null>(null)
  if (mounted && (phone === null || !open) && phone !== isMobile) {
    setPhone(isMobile)
  }
  /** The width the visitor dragged to, in px; null keeps the default from the classes. */
  const [width, setWidth] = useState<number | null>(null)

  // Read after mount: the server has no localStorage. Private windows can throw on access.
  useEffect(() => {
    try {
      const stored = Number(localStorage.getItem(WIDTH_KEY))
      if (stored > 0) setWidth(stored)
    } catch {}
  }, [])

  const body = loading ? (
    <div className="space-y-6">
      <SheetHeader>
        <SheetTitle className="sr-only">Loading</SheetTitle>
        <SheetDescription className="sr-only">
          Reading this {noun}.
        </SheetDescription>
        <Skeleton className="h-7 w-2/3" />
      </SheetHeader>
      <div className="space-y-4 px-4">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-full" />
          </div>
        ))}
      </div>
    </div>
  ) : failed && onRetry !== undefined ? (
    <DrawerReadFailed
      noun={noun}
      onRetry={onRetry}
      onClose={() => onOpenChange(false)}
      labels={readFailedLabels}
    />
  ) : record === null ? (
    <DrawerNotFound noun={noun} onClose={() => onOpenChange(false)} />
  ) : (
    children(record)
  )

  // Nothing until the frame is known: a record opened from a link would show the side sheet for a moment.
  if (phone === null) return null

  if (phone) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        {/* Keeps the field being typed in above the phone's keyboard. */}
        <DrawerPrimitive.VirtualKeyboardProvider>
          {/*
            A fixed height, so the drawer does not jump when the skeleton turns into the record.
            The sheet's parts (header, title) work in it: the drawer is a dialog underneath.
          */}
          <DrawerContent
            data-kit="record-sheet"
            className="[--drawer-content-height:85dvh]"
          >
            {/* The gap SheetContent puts between the header and the fields. */}
            <div className="flex min-h-0 flex-1 flex-col gap-4">{body}</div>
            <DrawerCloseButton />
          </DrawerContent>
        </DrawerPrimitive.VirtualKeyboardProvider>
      </Drawer>
    )
  }

  const resized = !isMobile && width !== null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        data-kit="record-sheet"
        className={
          resized
            ? 'data-[side=right]:md:max-w-[50vw] data-[side=right]:md:min-w-sm'
            : 'data-[side=right]:sm:max-w-2xl'
        }
        style={resized ? { width } : undefined}
      >
        {/* Drag the left edge to resize. The width stops at half the screen, so the list stays in view. */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize"
          className="absolute inset-y-0 left-0 z-10 hidden w-1.5 -translate-x-1/2 cursor-col-resize touch-none hover:bg-border md:block"
          onPointerDown={(event) =>
            event.currentTarget.setPointerCapture(event.pointerId)
          }
          // A mouse drag would select the drawer's text; mousedown starts the selection.
          onMouseDown={(event) => event.preventDefault()}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
            // The classes hold the shown width between min-w-sm and half the screen; the drop saves that.
            setWidth(window.innerWidth - event.clientX)
          }}
          onPointerUp={(event) => {
            event.currentTarget.releasePointerCapture(event.pointerId)
            const drawer = event.currentTarget.parentElement
            if (width === null || drawer === null) return
            // The width as shown, after the classes' limits, so another screen opens it at what the visitor saw.
            const shown = Math.round(drawer.getBoundingClientRect().width)
            setWidth(shown)
            try {
              localStorage.setItem(WIDTH_KEY, String(shown))
            } catch {}
          }}
        />
        {body}
      </SheetContent>
    </Sheet>
  )
}

/**
 * A record read by its id for a drawer opened from another entity's view, with the rows its pickers
 * choose from, read once the first time a record opens. What it returns is what the drawer takes: the
 * record, whether it is still being read, the options, and the handlers that keep the record current
 * as fields save, and tell the view behind on close whether anything changed.
 *
 * The readers are effect events, so inline closures need no memo.
 */
export function useRecordById<Row extends { id: string }, Options>({
  recordId,
  load,
  loadOptions,
  onClose,
}: {
  recordId: string | null
  /** Reads the record, or null when the id names none. */
  load: (recordId: string) => Promise<Row | null>
  loadOptions: () => Promise<Options>
  /** Called when the drawer closes, with whether anything was saved or deleted while it was open. */
  onClose: (changed: boolean) => void
}): {
  record: Row | null
  loading: boolean
  failed: boolean
  onRetry: () => void
  options: Options | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (recordId: string, patch: Partial<Row>) => void
  onDeleted: () => void
} {
  const readRecord = useEffectEvent(load)
  const readOptions = useEffectEvent(loadOptions)
  // The record is null when the server found none, and `failed` when the read did not complete.
  const [loaded, setLoaded] = useState<
    | { id: string; record: Row | null; failed: false }
    | { id: string; record: null; failed: true }
    | null
  >(null)
  // Bumped by a retry, so the read runs again for the same id.
  const [attempt, setAttempt] = useState(0)
  // Whether a write landed since the record opened: what the view behind needs to know on close.
  const [changed, setChanged] = useState(false)
  const [options, setOptions] = useState<Options | undefined>(undefined)

  useEffect(() => {
    if (recordId === null || options !== undefined) return
    let live = true
    void readOptions()
      .then((next) => {
        if (live) setOptions(next)
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [recordId, options])

  useEffect(() => {
    if (recordId === null) return
    let live = true
    setChanged(false)
    void readRecord(recordId)
      .then((record) => {
        if (live) setLoaded({ id: recordId, record, failed: false })
      })
      .catch(() => {
        if (live) setLoaded({ id: recordId, record: null, failed: true })
      })
    return () => {
      live = false
    }
  }, [recordId, attempt])

  // What was read for the id now open; a read for an earlier id is not shown for this one.
  const current = loaded !== null && loaded.id === recordId ? loaded : null
  return {
    record: current?.record ?? null,
    loading: recordId !== null && current === null,
    failed: current?.failed ?? false,
    onRetry: () => {
      setLoaded(null)
      setAttempt((count) => count + 1)
    },
    options,
    open: recordId !== null,
    onOpenChange: (isOpen) => {
      if (!isOpen) onClose(changed)
    },
    onSaved: (id, patch) => {
      setChanged(true)
      setLoaded((state) =>
        state !== null && state.id === id && state.record !== null
          ? { ...state, record: { ...state.record, ...patch }, failed: false }
          : state,
      )
    },
    onDeleted: () => onClose(true),
  }
}
