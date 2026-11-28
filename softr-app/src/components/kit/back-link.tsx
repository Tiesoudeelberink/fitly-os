import { Link } from '@tanstack/react-router'
import type { LinkProps } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '#/components/ui/button.tsx'
import { cn } from '#/lib/utils.ts'

/**
 * The way back from a page to the list it came from: an arrow and the list's name, at the page's top
 * edge. One place for it, so a page written by hand goes back the way a pattern's page does.
 */
export function BackLink({
  to,
  className,
  children,
}: {
  to: LinkProps['to']
  className?: string
  children: ReactNode
}) {
  return (
    <Button
      data-kit="back-link"
      variant="ghost"
      size="sm"
      className={cn('-ml-2', className)}
      nativeButton={false}
      render={<Link to={to} />}
    >
      <ArrowLeft />
      {children}
    </Button>
  )
}
