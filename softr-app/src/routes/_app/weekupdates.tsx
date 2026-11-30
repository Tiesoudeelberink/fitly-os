import { Link, createFileRoute } from '@tanstack/react-router'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { MessageCircle } from 'lucide-react'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { cn } from '#/lib/utils.ts'
import { loadWeeklyOverview } from '#/server/weekly.ts'
import { BUYER, TRIAL_SLUGS } from '#/server/performance.ts'

/**
 * Weekupdates: per client the status of this week's update, with a direct link to the Weekupdate
 * Generator in the client's Weekly workspace. Generating, approving and archiving happen there.
 */

const pageSettings = definePage({
  visibility: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
  title: 'Weekupdates',
})

export const Route = createFileRoute('/_app/weekupdates')({
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  loader: () => loadWeeklyOverview(),
  pendingComponent: () => <Skeleton className="h-96 rounded-2xl" />,
  component: WeekupdatesPage,
})

const TONE: Record<string, string> = {
  Verstuurd: 'border-positive/25 bg-positive-soft text-positive',
  Concept: 'border-warning/30 bg-warning-soft text-warning-strong',
  'Nog niet gegenereerd':
    'border-destructive/25 bg-destructive-soft text-destructive',
  Onbekend: 'bg-unknown-soft text-muted-foreground',
}

function WeekupdatesPage() {
  const rows = Route.useLoaderData()
  const order = ['Nog niet gegenereerd', 'Concept', 'Onbekend', 'Verstuurd']
  // Trial: only Balans Studio until sharing and security are settled.
  const list = rows
    .filter((r) => TRIAL_SLUGS.includes(r.slug))
    .sort(
      (a, b) =>
        order.indexOf(a.updateStatus) - order.indexOf(b.updateStatus) ||
        a.name.localeCompare(b.name, 'nl'),
    )
  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Weekupdates</h1>
        <p className="text-sm text-muted-foreground">
          Per klant de weekupdate van deze week. Maken, controleren en
          goedkeuren doe je in de Weekupdate Generator.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Proefperiode: alleen Balans Studio.
        </p>
      </div>
      <section className="overflow-hidden rounded-2xl border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Klant</th>
              <th className="px-3 py-2">Media buyer</th>
              <th className="px-3 py-2">Rapportageweek</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.slug} className="border-b last:border-0">
                <td className="px-3 py-2 font-medium">{r.name}</td>
                <td className="px-3 py-2">
                  {r.mediaBuyer ?? BUYER[r.slug] ?? 'Niet toegewezen'}
                </td>
                <td className="px-3 py-2">
                  {r.reportWeek ? `#${r.reportWeek}` : 'N/B'}
                </td>
                <td className="px-3 py-2">
                  <span
                    className={cn(
                      'rounded-lg border px-2 py-0.5 text-xs font-medium',
                      TONE[r.updateStatus],
                    )}
                  >
                    {r.updateStatus}
                  </span>
                </td>
                <td className="px-3 py-2 text-right">
                  <Link
                    to="/weekly/$slug"
                    params={{ slug: r.slug }}
                    search={{ tab: 'weekupdate' }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-ai-strong hover:underline"
                  >
                    <MessageCircle className="size-3.5" /> Weekupdate Generator
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
