import { XIcon } from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import { DrawerClose } from '#/components/ui/drawer.tsx'
import { cn } from '#/lib/utils.ts'

/**
 * The X in a bottom drawer's corner, where a sheet has its own. Swiping closes the drawer too, but not
 * everyone swipes, and a screen reader does not announce the backdrop.
 */
export function DrawerCloseButton({ className }: { className?: string }) {
  return (
    <DrawerClose
      data-kit="drawer-close-button"
      render={
        <Button
          variant="ghost"
          size="icon-sm"
          // The sheet's corner, moved down past the swipe handle.
          className={cn('absolute top-6 right-3', className)}
        />
      }
    >
      <XIcon />
      <span className="sr-only">Close</span>
    </DrawerClose>
  )
}
