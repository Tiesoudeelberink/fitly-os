import { useOfflineMode } from '@softr/sdk'
import { WifiOff } from 'lucide-react'
import { Badge } from '#/components/ui/badge.tsx'

/**
 * Keeps the app working offline and says so while there is no connection.
 * Render it once, from `RootDocument`, so every page is kept.
 */
export function OfflineBadge() {
  const { online } = useOfflineMode()

  // Always rendered, so screen readers announce the badge when it appears.
  // Starts below the tallest shell header (h-16), so it covers neither the app name nor the menu.
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[calc(4.5rem+env(safe-area-inset-top))] z-50 flex justify-center"
    >
      {!online && (
        <Badge variant="secondary">
          <WifiOff data-icon="inline-start" />
          You're offline. Showing the last saved data.
        </Badge>
      )}
    </div>
  )
}
