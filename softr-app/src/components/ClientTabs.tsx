import { Link } from '@tanstack/react-router'
import { cn } from '#/lib/utils.ts'

/**
 * The tabs of one client: Overzicht (client dashboard), Weekly, Content & Scripts and Taken. The client
 * stays the same when switching; each tab is its own page with the same client data.
 */
export function ClientTabs({
  slug,
  klantId,
  active,
}: {
  slug: string
  klantId?: string | null
  active: 'overzicht' | 'weekly' | 'content' | 'taken'
}) {
  const base = '-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap'
  const on = 'border-primary font-semibold text-foreground'
  const off = 'border-transparent text-muted-foreground hover:text-foreground'
  return (
    <nav className="flex gap-1 overflow-x-auto border-b" aria-label="Klant">
      <Link
        to="/klantdashboard/$slug"
        params={{ slug }}
        className={cn(base, active === 'overzicht' ? on : off)}
      >
        Overzicht
      </Link>
      <Link
        to="/weekly/$slug"
        params={{ slug }}
        className={cn(base, active === 'weekly' ? on : off)}
      >
        Weekly
      </Link>
      <Link
        to="/content-scripts/$slug"
        params={{ slug }}
        className={cn(base, active === 'content' ? on : off)}
      >
        Content &amp; Scripts
      </Link>
      <Link
        to="/taken"
        search={klantId ? { klant: klantId } : {}}
        className={cn(base, active === 'taken' ? on : off)}
      >
        Taken
      </Link>
    </nav>
  )
}
