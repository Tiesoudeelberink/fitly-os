import { Link, createFileRoute } from '@tanstack/react-router'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { PageHeader } from '#/components/kit/page-header.tsx'
import { Panel } from '#/components/kit/panel.tsx'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table.tsx'
import { DASH, stamp } from '#/lib/nl-format.ts'
import { loadKlantdashboards } from '#/server/klantdashboard.ts'

/** All clients with a client dashboard, as exported from FITLY OS. */

const pageSettings = definePage({
  visibility: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
  title: 'Klantdashboards',
})

export const Route = createFileRoute('/_app/klantdashboard/')({
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  loader: () => loadKlantdashboards(),
  pendingComponent: () => <Skeleton className="h-96 rounded-xl" />,
  component: ListPage,
})

function ListPage() {
  const rows = Route.useLoaderData()
  const latest =
    rows
      .map((r) => r.bijgewerkt)
      .filter((v): v is string => v !== null)
      .sort()
      .at(-1) ?? null
  return (
    <div className="space-y-6">
      <PageHeader
        title="Klantdashboards"
        description={`Per klant: garantie, beslissing, prestaties, sales en creatives. Berekend door FITLY OS, bijgewerkt ${stamp(latest)}.`}
      />
      <Panel title="Klanten" description={`${rows.length} klanten`}>
        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nog geen klantdashboards ingelezen.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Klant</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Data t/m</TableHead>
                <TableHead>Bijgewerkt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">
                    <Link
                      to="/klantdashboard/$slug"
                      params={{ slug: r.slug }}
                      className="hover:underline"
                    >
                      {r.klant}
                    </Link>
                  </TableCell>
                  <TableCell>{r.status ?? DASH}</TableCell>
                  <TableCell>
                    {r.datatm ? r.datatm.split('-').reverse().join('-') : DASH}
                  </TableCell>
                  <TableCell>{stamp(r.bijgewerkt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </div>
  )
}
