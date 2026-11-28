import { Button } from '#/components/ui/button.tsx'
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'

/**
 * What a drawer shows when the server finds no record for its id. One text covers a deleted record and
 * one the visitor cannot see, so the drawer never tells the visitor that a record they cannot see exists.
 */
export function DrawerNotFound({
  noun,
  onClose,
}: {
  /** The record's kind, lower case: "deal", "contact". */
  noun: string
  onClose: () => void
}) {
  return (
    <>
      <SheetHeader data-kit="drawer-not-found">
        <SheetTitle>This {noun} is not here</SheetTitle>
        <SheetDescription>
          It may have been deleted, or it is not one you can see.
        </SheetDescription>
      </SheetHeader>
      <SheetFooter data-kit="drawer-not-found">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      </SheetFooter>
    </>
  )
}

/** The words of the failed-read state, for an app in another language. */
export type DrawerReadFailedLabels = {
  title?: string
  description?: string
  retry?: string
  close?: string
}

/** What a drawer shows when the read of its record did not complete, so the visitor can try again. */
export function DrawerReadFailed({
  noun,
  onRetry,
  onClose,
  labels,
}: {
  /** The record's kind, lower case: "deal", "contact". */
  noun: string
  onRetry: () => void
  onClose: () => void
  labels?: DrawerReadFailedLabels
}) {
  const text = {
    title: `Could not load this ${noun}`,
    description: 'Try again in a moment.',
    retry: 'Try again',
    close: 'Close',
    ...labels,
  }
  return (
    <>
      <SheetHeader data-kit="drawer-read-failed">
        <SheetTitle>{text.title}</SheetTitle>
        <SheetDescription>{text.description}</SheetDescription>
      </SheetHeader>
      <SheetFooter data-kit="drawer-read-failed">
        <Button variant="outline" onClick={onClose}>
          {text.close}
        </Button>
        <Button onClick={onRetry}>{text.retry}</Button>
      </SheetFooter>
    </>
  )
}
