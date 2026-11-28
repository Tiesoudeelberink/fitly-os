import { Outlet, useRouter, useRouterState } from '@tanstack/react-router'
import type { ParsedLocation } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { cn } from '#/lib/utils.ts'

// A fast click shows nothing. Once shown, the bar stays long enough not to flash.
const REVEAL_MS = 150
const MIN_SHOWN_MS = 300

/**
 * True while the current page reloads for a new search, filter or page of rows.
 * A list dims its results on it. A click to another page is not one: the layout shows that.
 *
 * A new search counts only when it changes what a loader reads, as its route's `loaderDeps` say.
 * So opening a record in a drawer does not dim the list. A reload after a save still does.
 */
export function usePageReload() {
  const router = useRouter()
  // A match id carries its route's `loaderDeps`, so equal ids read the same rows.
  const readKey = (location: ParsedLocation) =>
    router
      .matchRoutes(location)
      .map((match) => match.id)
      .join()
  return useRouterState({
    select: (s) =>
      s.isLoading &&
      s.resolvedLocation !== undefined &&
      s.location.pathname === s.resolvedLocation.pathname &&
      (s.location.href === s.resolvedLocation.href ||
        readKey(s.location) !== readKey(s.resolvedLocation)),
  })
}

/**
 * Whether a change of path is loading, and whether its loading state is on screen.
 *
 * It shows once the load has taken a moment, and stays at least `MIN_SHOWN_MS`.
 */
function usePageChange() {
  const loading = useRouterState({
    select: (s) =>
      s.isLoading &&
      s.resolvedLocation !== undefined &&
      s.location.pathname !== s.resolvedLocation.pathname,
  })
  const [shownAt, setShownAt] = useState<number | null>(null)

  useEffect(() => {
    if (loading) {
      if (shownAt !== null) return
      const timer = setTimeout(() => setShownAt(Date.now()), REVEAL_MS)
      return () => clearTimeout(timer)
    }
    if (shownAt === null) return
    const timer = setTimeout(
      () => setShownAt(null),
      shownAt + MIN_SHOWN_MS - Date.now(),
    )
    return () => clearTimeout(timer)
  }, [loading, shownAt])

  return { loading, shown: shownAt !== null }
}

/** A thin bar at the top of the window while the next page loads. A layout renders it once. */
export function NavigationProgress({ className }: { className?: string }) {
  if (!usePageChange().shown) return null
  return (
    <div
      data-kit="navigation-progress"
      role="progressbar"
      aria-label="Loading page"
      className={cn(
        'fixed inset-x-0 top-0 z-50 h-0.5 motion-safe:animate-in motion-safe:fade-in',
        className,
      )}
    >
      <div className="size-full bg-primary motion-safe:animate-pulse" />
    </div>
  )
}

/**
 * A layout's `<Outlet />`. While the next page loads, the old page stays and dims a little.
 *
 * The dim ends as soon as the page is ready, so a loaded page is never dimmed.
 * A slow page swaps in its route's `pendingComponent` after the route's `pendingMs`.
 * The skeleton is not dimmed: the router marks its match `pending` while it shows.
 * Same-page changes (search, filters, paging) do not dim, so a filter bar stays as it is.
 * The wrapper takes no box, so the page stays a direct child of the layout's flex column.
 */
export function PageOutlet() {
  const { loading, shown } = usePageChange()
  const skeleton = useRouterState({
    select: (s) => s.matches.some((m) => m.status === 'pending'),
  })
  return (
    <div
      data-kit="page-outlet"
      data-loading={(loading && shown && !skeleton) || undefined}
      className="contents *:transition-opacity *:duration-200 data-loading:*:opacity-70"
    >
      <Outlet />
    </div>
  )
}
