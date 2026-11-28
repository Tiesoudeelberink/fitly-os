import { Link, createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import {
  defineQuery,
  definePage,
  guardRoute,
  pageHead,
  useCurrentUser,
  formatDate,
  formatNumber,
  useFormatting,
} from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { PageHeader } from '#/components/kit/page-header.tsx'
import { todayIn } from '#/lib/today.ts'
import { Button } from '#/components/ui/button.tsx'
import { Panel } from '#/components/kit/panel.tsx'
import { StatTile } from '#/components/kit/stat-tile.tsx'
import { StatusBadge } from '#/components/kit/status-badge.tsx'
import { Item } from '#/components/ui/item.tsx'
import { fieldText } from '#/lib/field-text.ts'
import { toneOf } from '#/lib/figures.ts'
import { LocaleText } from '#/components/kit/locale-text.tsx'

/**
 * A dashboard from a list of panels over one or more tables, every number a server-side aggregate rather
 * than a count of fetched rows: a page holds at most 100 records, so `records.length` would understate any
 * real table and the number would quietly be wrong rather than visibly missing.
 *
 * One query per table the panels read, one server function running every panel's request at once, and a
 * tile, a chart or a list per panel. The panels are the call's; this file holds what every dashboard has.
 */

const pageSettings = definePage({
  visibility: { userGroupTypes: ['LOGGED_IN_USERS'] },
  title: 'Vandaag',
})

const klantenQuery = defineQuery({
  id: 'metricsHomeKlanten',
  datasourceId: '763fd786-b22e-4af7-92ba-9105d9c9d214',
  fields: {
    Risico: 'Y4Rgy',
    Naam: 'UwxjZ',
    'Contract eind': '3RDoy',
    Risicoscore: 'HbsON',
    'Meta data t/m': 'CzM60',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'] },
})

const resultatenQuery = defineQuery({
  id: 'metricsHomeResultaten',
  datasourceId: '43ada7e5-703b-4544-82e8-c5c879acba78',
  fields: {
    Periode: '8g7HA',
    Spend: 'NOsxl',
    'Meta-leads': 'JtLw4',
    Klanten: 'vzV7M',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'] },
})

const mijnTakenQuery = defineQuery({
  id: 'metricsHomeMijnTaken',
  datasourceId: '284ccc58-4c9e-449d-8792-42ede4b7c333',
  fields: {
    Titel: 'eSQU1',
    Status: 'HvkA3',
    Deadline: '6FU1b',
    Klant: 'ssYHz',
    'Toegewezen aan': 'Lx5R8',
    Prioriteit: 'yKBCu',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'] },
})

/** The Users row the signed-in visitor is: a link holds a row id and the session an account, so the row is found by email. */
const visitorQuery = defineQuery({
  id: 'metricsHomeVisitor',
  datasourceId: '1fb6ef66-e03f-450f-8f29-993a814256ed',
  fields: {
    Email: 'loNrG',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'] },
})

const takenQuery = defineQuery({
  id: 'metricsHomeTaken',
  datasourceId: '284ccc58-4c9e-449d-8792-42ede4b7c333',
  fields: {
    Status: 'HvkA3',
    Deadline: '6FU1b',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'] },
})

const klantupdatesQuery = defineQuery({
  id: 'metricsHomeKlantupdates',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
  fields: {
    Status: 'c21UV',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'] },
})

/** The headline, in the business's words, and the line under it on what the page shows. */
const TITLE = 'Wat vraagt vandaag aandacht?'
const SUBTITLE =
  'Risico, taken en klantupdates van het hele team, met de resultaten van de afgelopen 30 dagen.'

/** True when the headline greets the signed-in visitor by name: a home that is their own work. */
const GREET = true as boolean

const loadDashboard = createServerFn().handler(async ({ context }) => {
  // Read on the server, so the header's date and every overdue row agree with the figures. It is today in
  // the app's time zone, and in UTC while a first visit has not reported the visitor's zone.
  const today = todayIn(context.formatting.timeZone).day
  const email = context.user?.email
  const { records: own } =
    email === undefined
      ? { records: [] }
      : await ds
          .list(visitorQuery)
          .where((q) => q['Email'].is(email))
          .limit(1)
  // A visitor with no row of their own is linked from nothing, which an id no row has says.
  const me = own[0]?.id ?? 'nobody'
  const [
    p1,
    p2,
    p3,
    p4,
    p5,
    klantenRisicoChoices,
    spend,
    leads,
    klanten,
    spendKlantKnown,
    rowsTotal,
    spendKnown,
    leadsKnown,
    klantenKnown,
    mijn,
    mijnPrioriteit,
    latest,
  ] = await Promise.all([
    ds
      .metric(klantenQuery, (q) => q.$count)
      .where((q) => q['Risico'].is('af91bf80-dcba-4bbd-9325-60627d656812')),
    ds
      .metric(takenQuery, (q) => q.$count)
      .where((q) => q['Status'].is('19384e2b-123f-43eb-95f7-0bc1a421519e')),
    ds
      .metric(takenQuery, (q) => q.$count)
      .where((q) =>
        q.$and(
          q['Status'].is('19384e2b-123f-43eb-95f7-0bc1a421519e'),
          q['Deadline'].lt(today),
        ),
      ),
    ds
      .metric(klantupdatesQuery, (q) => q.$count)
      .where((q) => q['Status'].is('687946c0-c5e5-4e99-9c79-97e831ee4874')),
    ds
      .list(klantenQuery)
      .where((q) =>
        q['Risico'].isOneOf([
          'af91bf80-dcba-4bbd-9325-60627d656812',
          '4515b2d7-85c1-43db-afe3-d24a246a1a5e',
        ]),
      )
      .orderBy((q) => q['Risicoscore'].desc)
      .limit(6),
    ds.choices(klantenQuery, 'Risico'),
    ds
      .metric(resultatenQuery, (q) => q['Spend'].sum)
      .where((q) => q['Periode'].is('6c0cac0d-6f38-4a3a-a05e-b7a747359d8e')),
    ds
      .metric(resultatenQuery, (q) => q['Meta-leads'].sum)
      .where((q) => q['Periode'].is('6c0cac0d-6f38-4a3a-a05e-b7a747359d8e')),
    ds
      .metric(resultatenQuery, (q) => q['Klanten'].sum)
      .where((q) => q['Periode'].is('6c0cac0d-6f38-4a3a-a05e-b7a747359d8e')),
    // Cost per client counts only the spend of rows whose client count is known.
    ds
      .metric(resultatenQuery, (q) => q['Spend'].sum)
      .where((q) =>
        q.$and(
          q['Periode'].is('6c0cac0d-6f38-4a3a-a05e-b7a747359d8e'),
          q['Klanten'].isNotEmpty(),
        ),
      ),
    ds
      .metric(resultatenQuery, (q) => q.$count)
      .where((q) => q['Periode'].is('6c0cac0d-6f38-4a3a-a05e-b7a747359d8e')),
    ds
      .metric(resultatenQuery, (q) => q.$count)
      .where((q) =>
        q.$and(
          q['Periode'].is('6c0cac0d-6f38-4a3a-a05e-b7a747359d8e'),
          q['Spend'].isNotEmpty(),
        ),
      ),
    ds
      .metric(resultatenQuery, (q) => q.$count)
      .where((q) =>
        q.$and(
          q['Periode'].is('6c0cac0d-6f38-4a3a-a05e-b7a747359d8e'),
          q['Meta-leads'].isNotEmpty(),
        ),
      ),
    ds
      .metric(resultatenQuery, (q) => q.$count)
      .where((q) =>
        q.$and(
          q['Periode'].is('6c0cac0d-6f38-4a3a-a05e-b7a747359d8e'),
          q['Klanten'].isNotEmpty(),
        ),
      ),
    ds
      .list(mijnTakenQuery)
      .where((q) =>
        q.$and(
          q['Status'].is('19384e2b-123f-43eb-95f7-0bc1a421519e'),
          q['Toegewezen aan'].isOneOf([me]),
        ),
      )
      .orderBy((q) => q['Deadline'].asc)
      .limit(5),
    ds.choices(mijnTakenQuery, 'Prioriteit'),
    ds
      .list(klantenQuery)
      .where((q) => q['Meta data t/m'].isNotEmpty())
      .orderBy((q) => q['Meta data t/m'].desc)
      .limit(1),
  ])
  const klantenSum = klanten.value
  const costPerKlant =
    klantenSum !== null && klantenSum > 0 && spendKlantKnown.value !== null
      ? spendKlantKnown.value / klantenSum
      : null
  return {
    today,
    now: new Date().toISOString(),
    p1: p1.value,
    p2: p2.value,
    p3: p3.value,
    p4: p4.value,
    p5: p5.records,
    klantenRisicoChoices,
    resultaten: {
      spend: spend.value,
      leads: leads.value,
      klanten: klantenSum,
      costPerKlant,
      rowsTotal: rowsTotal.value,
      spendKnown: spendKnown.value,
      leadsKnown: leadsKnown.value,
      klantenKnown: klantenKnown.value,
    },
    mijn: mijn.records,
    mijnPrioriteit,
    latestMeta: fieldText(latest.records[0]?.fields['Meta data t/m']),
  }
})

export const Route = createFileRoute('/_app/vandaag')({
  beforeLoad: guardRoute(pageSettings),
  head: pageHead(pageSettings),
  loader: () => loadDashboard(),
  pendingComponent: LoadingSkeleton,
  component: DashboardPage,
})

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-6 xl:grid-cols-4">
          <Skeleton className="h-32 rounded-xl sm:col-span-3 xl:col-span-1" />
          <Skeleton className="h-32 rounded-xl sm:col-span-3 xl:col-span-1" />
          <Skeleton className="h-32 rounded-xl sm:col-span-3 xl:col-span-1" />
          <Skeleton className="h-32 rounded-xl sm:col-span-3 xl:col-span-1" />
        </div>
        <div className="flex flex-wrap gap-4">
          <Skeleton className="h-80 rounded-xl min-w-[16rem] grow basis-[calc(33.333%-0.667rem)]" />
        </div>
      </div>
    </div>
  )
}

function DashboardPage() {
  const data = Route.useLoaderData()
  const formatting = useFormatting()
  const firstName = useCurrentUser()?.fullName.trim().split(/\s+/)[0] ?? ''
  const headline =
    GREET && firstName !== '' ? `Welkom terug, ${firstName}` : TITLE
  const dateLine = formatDate(data.today, formatting, { dateStyle: 'full' })
  const r = data.resultaten
  const euro = (value: number | null) =>
    value === null ? null : `€ ${formatNumber(Math.round(value), formatting)}`
  /** An unknown figure reads N/B, never 0. */
  const figure = (text: string | null) =>
    text === null ? <span className="text-muted-foreground">N/B</span> : text
  const bekend = (known: number) =>
    r.rowsTotal === 0
      ? 'Geen resultaten voor 30 dagen'
      : `${formatNumber(known, formatting)} van ${formatNumber(r.rowsTotal, formatting)} klanten bekend`
  const resultatenLink = { periode: '6c0cac0d-6f38-4a3a-a05e-b7a747359d8e' }

  return (
    <div className="space-y-6">
      <PageHeader
        title={headline}
        description={
          <LocaleText>
            {[dateLine, SUBTITLE].filter((text) => text !== '').join(' · ')}
          </LocaleText>
        }
      >
        <Button
          nativeButton={false}
          render={<Link to="/taken" search={{ mine: true }} />}
        >
          Mijn taken
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to="/klanten" />}
        >
          Klanten
        </Button>
      </PageHeader>
      {/* One gap between the tiles and the panels, the same as between the panels' rows. */}
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-6 xl:grid-cols-4">
          <Link
            to="/klanten"
            search={{ risico: 'af91bf80-dcba-4bbd-9325-60627d656812' }}
            className="block h-full sm:col-span-3 xl:col-span-1"
          >
            <StatTile
              label="Hoog risico"
              value={formatNumber(data.p1, formatting)}
              caption="Klanten met risico hoog"
              alert={data.p1 > 0}
            />
          </Link>
          <Link
            to="/taken"
            className="block h-full sm:col-span-3 xl:col-span-1"
          >
            <StatTile
              label="Open taken"
              value={formatNumber(data.p2, formatting)}
              caption="Nog niet afgerond"
            />
          </Link>
          <Link
            to="/taken"
            search={{ overdue: true }}
            className="block h-full sm:col-span-3 xl:col-span-1"
          >
            <StatTile
              label="Te laat"
              value={formatNumber(data.p3, formatting)}
              caption="Open met deadline voor vandaag"
              alert={data.p3 > 0}
            />
          </Link>
          <Link
            to="/updates"
            search={{ status: '687946c0-c5e5-4e99-9c79-97e831ee4874' }}
            className="block h-full sm:col-span-3 xl:col-span-1"
          >
            <StatTile
              label="Updates in concept"
              value={formatNumber(data.p4, formatting)}
              caption="Nog niet verstuurd"
            />
          </Link>
        </div>
        <h2 className="pt-2 text-sm font-medium text-muted-foreground">
          Resultaten afgelopen 30 dagen
        </h2>
        <div className="grid gap-4 sm:grid-cols-6 xl:grid-cols-4">
          <Link
            to="/resultaten"
            search={resultatenLink}
            className="block h-full sm:col-span-3 xl:col-span-1"
          >
            <StatTile
              label="Spend"
              value={figure(euro(r.spend))}
              caption={bekend(r.spendKnown)}
            />
          </Link>
          <Link
            to="/resultaten"
            search={resultatenLink}
            className="block h-full sm:col-span-3 xl:col-span-1"
          >
            <StatTile
              label="Meta-leads"
              value={figure(
                r.leads === null ? null : formatNumber(r.leads, formatting),
              )}
              caption={bekend(r.leadsKnown)}
            />
          </Link>
          <Link
            to="/resultaten"
            search={resultatenLink}
            className="block h-full sm:col-span-3 xl:col-span-1"
          >
            <StatTile
              label="Klanten"
              value={figure(
                r.klanten === null ? null : formatNumber(r.klanten, formatting),
              )}
              caption={bekend(r.klantenKnown)}
            />
          </Link>
          <Link
            to="/resultaten"
            search={resultatenLink}
            className="block h-full sm:col-span-3 xl:col-span-1"
          >
            <StatTile
              label="Kosten per klant"
              value={figure(euro(r.costPerKlant))}
              caption={
                r.rowsTotal === 0
                  ? 'Geen resultaten voor 30 dagen'
                  : `Spend gedeeld door klanten, ${formatNumber(r.klantenKnown, formatting)} van ${formatNumber(r.rowsTotal, formatting)} bekend`
              }
            />
          </Link>
        </div>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4">
            <Panel
              title="Klanten met hoog risico"
              description="Risico hoog of let op, hoogste risicoscore eerst"
              action={
                <Link
                  to="/klanten"
                  search={{
                    risico:
                      'af91bf80-dcba-4bbd-9325-60627d656812,4515b2d7-85c1-43db-afe3-d24a246a1a5e',
                  }}
                  className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  Alles bekijken →
                </Link>
              }
              className="min-w-[16rem] grow basis-[calc(33.333%-0.667rem)]"
            >
              {data.p5.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Geen klanten met verhoogd risico
                </p>
              ) : (
                <ul className="divide-y [&>li:has(+li>a:hover)]:border-transparent [&>li:has(>a:hover)]:border-transparent">
                  {data.p5.map((row) => (
                    <li key={row.id}>
                      <Item
                        className="flex-nowrap"
                        render={
                          <Link
                            to="/klanten/$recordId"
                            params={{ recordId: row.id }}
                          />
                        }
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {fieldText(row.fields['Naam']) || 'Zonder naam'}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            <LocaleText>
                              {fieldText(row.fields['Contract eind']) === ''
                                ? 'Contract eind: N/B'
                                : `Contract eind: ${formatDate(fieldText(row.fields['Contract eind']), formatting, { dateStyle: 'medium' })}`}
                            </LocaleText>
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          {fieldText(row.fields['Risico']) === '' ? null : (
                            <StatusBadge
                              label={fieldText(row.fields['Risico'])}
                              color={toneOf(
                                data.klantenRisicoChoices,
                                fieldText(row.fields['Risico']),
                              )}
                            />
                          )}
                        </div>
                      </Item>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel
              title="Mijn open taken"
              description="Op deadline, de eerstvolgende bovenaan"
              action={
                <Link
                  to="/taken"
                  search={{ mine: true }}
                  className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  Alles bekijken →
                </Link>
              }
              className="min-w-[16rem] grow basis-[calc(33.333%-0.667rem)]"
            >
              {data.mijn.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Geen open taken
                </p>
              ) : (
                <ul className="divide-y [&>li:has(+li>a:hover)]:border-transparent [&>li:has(>a:hover)]:border-transparent">
                  {data.mijn.map((row) => {
                    const deadline = fieldText(row.fields['Deadline'])
                    const late = deadline !== '' && deadline < data.today
                    const klant = fieldText(row.fields['Klant'])
                    const prioriteit = fieldText(row.fields['Prioriteit'])
                    return (
                      <li key={row.id}>
                        <Item
                          className="flex-nowrap"
                          render={
                            <Link
                              to="/taken"
                              search={{ record: row.id }}
                              resetScroll={false}
                            />
                          }
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {fieldText(row.fields['Titel']) || 'Zonder naam'}
                            </p>
                            <p
                              className={
                                late
                                  ? 'truncate text-xs text-destructive'
                                  : 'truncate text-xs text-muted-foreground'
                              }
                            >
                              <LocaleText>
                                {[
                                  klant,
                                  deadline === ''
                                    ? 'Geen deadline'
                                    : formatDate(deadline, formatting, {
                                        dateStyle: 'medium',
                                      }),
                                ]
                                  .filter((text) => text !== '')
                                  .join(' · ')}
                              </LocaleText>
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            {prioriteit === '' ? null : (
                              <StatusBadge
                                label={prioriteit}
                                color={toneOf(data.mijnPrioriteit, prioriteit)}
                              />
                            )}
                          </div>
                        </Item>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Panel>
          </div>
          <p className="text-xs text-muted-foreground">
            <LocaleText>{`Cijfers: FITLY OS (Meta + GoHighLevel), laatst bijgewerkt ${data.latestMeta === '' ? 'N/B' : formatDate(data.latestMeta, formatting, { dateStyle: 'medium' })}. Klanten tellen bij de periode van hun lead.`}</LocaleText>
          </p>
        </div>
      </div>
    </div>
  )
}
