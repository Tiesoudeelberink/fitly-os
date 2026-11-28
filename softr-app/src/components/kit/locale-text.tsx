import { useSyncExternalStore } from 'react'

function subscribeNever() {
  return () => {}
}

// Module-level callbacks, so React does not schedule a snapshot check on each render.
function snapshotHydrated() {
  return true
}

function snapshotServer() {
  return false
}

/**
 * Text that a browser can write differently from the server, such as a line with a date or "3 days ago".
 * Each JavaScript engine has its own locale data: Safari writes `1 Sep 2026` where the server writes
 * `1 Sept 2026`. While React hydrates, the span stays empty, so React keeps the server's text and does
 * not compare it. After hydration, the span shows the browser's text. For a date alone, use the SDK's
 * `FormattedDate`, which does the same.
 */
export function LocaleText({
  className,
  children,
}: {
  className?: string
  children: string
}) {
  const hydrated = useSyncExternalStore(
    subscribeNever,
    snapshotHydrated,
    snapshotServer,
  )
  const hydrating = !hydrated && typeof document !== 'undefined'
  return (
    <span data-kit="locale-text" className={className} suppressHydrationWarning>
      {hydrating ? '' : children}
    </span>
  )
}
