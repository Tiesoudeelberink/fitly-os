import { useId } from 'react'
import type { ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/dialog.tsx'
import { FieldError } from '#/components/ui/field.tsx'
import { Label } from '#/components/ui/label.tsx'
import { Switch } from '#/components/ui/switch.tsx'

/** The words of the Add window, for a page that names its action its own way. */
export type AddDialogLabels = {
  /** The Add button. "Add company" when left out. */
  trigger?: string
  /** The window's title. "New company" when left out. */
  title?: string
  /** The line a screen reader reads under the title. "Fill in what you know and create the company." when left out. A `hint` replaces it. */
  description?: string
  /** The submit. "Create company" when left out. */
  submit?: string
  /** The submit while it saves. "Creating…" when left out. */
  pending?: string
  /** The switch that keeps the window open. "Create more" when left out. */
  createMore?: string
  /** The keyboard hint beside the submit. "Ctrl or ⌘ + Enter" when left out. */
  shortcut?: string
}

/**
 * The Add button a page owns and the window it opens, around whatever fields the caller puts in it: the
 * title, Ctrl or ⌘ + Enter to create, a Create more switch, and the error beside the button. The caller
 * holds the fields and the save; this holds the frame, so every Add window in the app reads the same.
 */
export function AddDialog({
  singular,
  labels = {},
  trigger = 'primary',
  placement = 'center',
  hint,
  open,
  onOpenChange,
  saving,
  error,
  createMore,
  onCreateMoreChange,
  onSubmit,
  noValidate = false,
  className,
  children,
}: {
  /** What one record is called, in the button, the title and the submit: "company". */
  singular: string
  /** Words for this page only. Pass them here, so the other Add windows in the app keep theirs. */
  labels?: AddDialogLabels
  /** How the button opening it reads: the page's own action, or a smaller one beside a related section's heading. */
  trigger?: 'primary' | 'secondary'
  /**
   * Where the window sits. Centred, for a form whose height its fields fix. At the top, for a window
   * that grows as the visitor types, so it grows downward and the line being typed holds still.
   */
  placement?: 'center' | 'top'
  /** A line under the title, when the fields need one. */
  hint?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  saving: boolean
  /** Why the last save failed, shown beside the button; empty while it has not. */
  error: string
  createMore: boolean
  onCreateMoreChange: (next: boolean) => void
  onSubmit: () => void | Promise<void>
  /**
   * True when the caller checks its own fields and shows each problem under it, so the browser's popups
   * stay off. Left false, a field's `required` or `type="email"` is checked by the browser.
   */
  noValidate?: boolean
  /** Goes on the Add button, the part that sits in the page. */
  className?: string
  children: ReactNode
}) {
  const moreId = useId()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          trigger === 'primary' ? (
            <Button className={className} />
          ) : (
            <Button variant="outline" size="sm" className={className} />
          )
        }
      >
        <Plus />
        {labels.trigger ?? `Add ${singular}`}
      </DialogTrigger>
      <DialogContent
        className={
          placement === 'top'
            ? 'top-[12vh] flex max-h-[calc(88svh-1rem)] translate-y-0 flex-col sm:max-w-2xl'
            : 'flex max-h-[calc(100svh-2rem)] flex-col sm:max-w-2xl'
        }
      >
        {/* A long form scrolls between its title and its footer, so the Create button stays in view. */}
        <form
          noValidate={noValidate}
          data-kit="add-dialog"
          className="flex min-h-0 flex-1 flex-col gap-4"
          onSubmit={(event) => {
            // Only this form's own submit creates. A form in a panel it opened, such as a sheet, submits
            // through here too, by the React tree.
            if (event.target !== event.currentTarget) return
            event.preventDefault()
            void onSubmit()
          }}
          onKeyDown={(event) => {
            // Only a key in this form: one in a dialog it opened reaches here too, through the portal.
            if (
              !(event.target instanceof Node) ||
              !event.currentTarget.contains(event.target)
            )
              return
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              if (!saving) void onSubmit()
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>{labels.title ?? `New ${singular}`}</DialogTitle>
            {hint === undefined ? (
              <DialogDescription className="sr-only">
                {labels.description ?? `Fill in what you know and create the ${singular}.`}
              </DialogDescription>
            ) : (
              <DialogDescription>{hint}</DialogDescription>
            )}
          </DialogHeader>
          {/* The scroll area reaches the dialog's edges, so the scrollbar sits there and focus rings are not cut. The vertical padding keeps the rings of the first and last field. */}
          <div className="-mx-4 -my-1 min-h-0 flex-1 overflow-y-auto px-4 py-1">
            {children}
          </div>
          <DialogFooter className="shrink-0 flex-row flex-wrap items-center justify-between sm:justify-between">
            <div className="flex items-center gap-2">
              <Switch
                id={moreId}
                size="sm"
                checked={createMore}
                onCheckedChange={onCreateMoreChange}
              />
              <Label htmlFor={moreId}>{labels.createMore ?? 'Create more'}</Label>
            </div>
            <div className="flex items-center gap-3">
              {error === '' ? (
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  {labels.shortcut ?? 'Ctrl or ⌘ + Enter'}
                </span>
              ) : (
                <FieldError>{error}</FieldError>
              )}
              <Button type="submit" size="sm" disabled={saving}>
                {saving
                  ? (labels.pending ?? 'Creating…')
                  : (labels.submit ?? `Create ${singular}`)}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
