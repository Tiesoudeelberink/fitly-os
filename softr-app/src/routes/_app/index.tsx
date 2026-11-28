import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { useMemo } from 'react'
import { ExternalLink } from 'lucide-react'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { PageHeader } from '#/components/kit/page-header.tsx'
import { Panel } from '#/components/kit/panel.tsx'
import { StatTile } from '#/components/kit/stat-tile.tsx'
import { StatusBadge } from '#/components/kit/status-badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table.tsx'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'
import { toneOf } from '#/lib/figures.ts'
import { OptionSelect } from '#/components/kit/option-select.tsx'
import { DASH, euro, pct, stamp, whole } from '#/lib/nl-format.ts'
import { loadAccountsDashboard } from '#/server/accounts.ts'
import type { Account, Week } from '#/server/accounts.ts'

/**
 * The main dashboard: every client account we have had, how it stands, and whether its full
 * Performance Report & Archief exists. Tiles, a status × archive matrix, what still has to happen,
 * and the full list with filters. Every filter lives in the address, so a click on a figure is a link.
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
  title: 'Accounts',
})

const STATUSES = [
  'Live',
  'Onboarding',
  'Coaching',
  'On hold',
  'Gestopt',
  'Onbekend (geen ClickUp-kaart)',
] as const
const ARCHIEF = ['Klaar', 'Komt nog', 'Ontbreekt'] as const
const ARCHIEF_ICON: Record<string, string> = {
  Klaar: '✅',
  'Komt nog': '⏳',
  Ontbreekt: '❌',
}
const META = ['Ja', 'Nee', 'Geblokkeerd'] as const

type Search = {
  status?: string
  archief?: string
  mb?: string
  meta?: string
  ghl?: 'ja' | 'nee'
  q?: string
  account?: string
}

const str = (v: unknown) => (typeof v === 'string' && v !== '' ? v : undefined)

export const Route = createFileRoute('/_app/')({
  validateSearch: (search: Record<string, unknown>): Search => ({
    status: str(search.status),
    archief: str(search.archief),
    mb: str(search.mb),
    meta: str(search.meta),
    ghl: search.ghl === 'ja' || search.ghl === 'nee' ? search.ghl : undefined,
    q: str(search.q),
    account: str(search.account),
  }),
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  loader: () => loadAccountsDashboard(),
  pendingComponent: LoadingSkeleton,
  component: AccountsDashboard,
})

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-xl" />
    </div>
  )
}

const statusRank = (s: string | null) => {
  const i = STATUSES.indexOf((s ?? '') as (typeof STATUSES)[number])
  return i === -1 ? STATUSES.length : i
}

function matches(a: Account, s: Search) {
  if (s.status && !s.status.split(',').includes(a.status ?? '')) return false
  if (s.archief && a.archief !== s.archief) return false
  if (
    s.mb &&
    (s.mb === '__none' ? a.mediaBuyer !== null : a.mediaBuyer !== s.mb)
  )
    return false
  if (s.meta && a.metaToegang !== s.meta) return false
  if (s.ghl === 'ja' && a.ghl === null) return false
  if (s.ghl === 'nee' && a.ghl !== null) return false
  if (s.q && !a.klant.toLowerCase().includes(s.q.toLowerCase())) return false
  return true
}

function AccountsDashboard() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const all = data.accounts
  const total = all.length

  const count = (f: (a: Account) => boolean) => all.filter(f).length
  const byStatus = (s: string) => count((a) => a.status === s)
  const byArchief = (s: string) => count((a) => a.archief === s)
  const byMeta = (s: string) => count((a) => a.metaToegang === s)
  const klaar = byArchief('Klaar')

  const todo = [
    {
      n: count((a) => a.status === 'Live' && a.metaToegang === 'Nee'),
      title: 'Live zonder Meta-toegang',
      action: 'Toegang regelen in de Fitly Business Manager.',
      search: { status: 'Live', meta: 'Nee' } satisfies Search,
    },
    {
      n: count(
        (a) =>
          (a.status === 'On hold' || a.status === 'Gestopt') &&
          a.archief === 'Ontbreekt' &&
          a.ghl !== null,
      ),
      title: 'On hold of gestopt, archief ontbreekt, wél GHL',
      action: 'GHL-archief veiligstellen.',
      search: {
        status: 'On hold,Gestopt',
        archief: 'Ontbreekt',
        ghl: 'ja',
      } satisfies Search,
    },
    {
      n: byMeta('Geblokkeerd'),
      title: 'Meta-toegang geblokkeerd',
      action: 'Klant moet de openstaande betaling oplossen.',
      search: { meta: 'Geblokkeerd' } satisfies Search,
    },
  ]

  const buyers = useMemo(
    () =>
      [
        ...new Set(
          all.map((a) => a.mediaBuyer).filter((v): v is string => v !== null),
        ),
      ].sort((a, b) => a.localeCompare(b, 'nl')),
    [all],
  )
  const rows = useMemo(
    () =>
      all
        .filter((a) => matches(a, search))
        .sort(
          (a, b) =>
            statusRank(a.status) - statusRank(b.status) ||
            a.klant.localeCompare(b.klant, 'nl'),
        ),
    [all, search],
  )
  const filtered =
    search.status !== undefined ||
    search.archief !== undefined ||
    search.mb !== undefined ||
    search.meta !== undefined ||
    search.ghl !== undefined ||
    search.q !== undefined
  const selected = all.find((a) => a.id === search.account) ?? null
  const set = (patch: Partial<Search>) =>
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    })

  const tile = 'block h-full'
  return (
    <div className="space-y-6">
      <PageHeader
        title="Alle accounts"
        description={`Alle klantaccounts die we hebben gehad, hoe ze ervoor staan en of het archief compleet is. Bron: import uit ClickUp, laatst bijgewerkt ${stamp(data.updated)}.`}
      >
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to="/weekupdate" />}
        >
          Weekupdate
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-7">
        <Link to="/" className={tile}>
          <StatTile
            label="Totaal accounts"
            value={whole(total)}
            caption="Alle rijen"
          />
        </Link>
        {STATUSES.slice(0, 5).map((s) => (
          <Link key={s} to="/" search={{ status: s }} className={tile}>
            <StatTile label={s} value={whole(byStatus(s))} caption="Accounts" />
          </Link>
        ))}
        <Link to="/" search={{ status: STATUSES[5] }} className={tile}>
          <StatTile
            label="Onbekend"
            value={whole(byStatus(STATUSES[5]))}
            caption="Geen ClickUp-kaart"
          />
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link to="/" search={{ archief: 'Klaar' }} className={tile}>
          <StatTile
            label="Archief klaar ✅"
            value={`${whole(klaar)} van ${whole(total)}`}
            progress={total === 0 ? 0 : klaar / total}
            caption="Rapport en datasets staan in Drive"
          />
        </Link>
        <Link to="/" search={{ archief: 'Komt nog' }} className={tile}>
          <StatTile
            label="Archief komt nog ⏳"
            value={whole(byArchief('Komt nog'))}
            caption="Lopend, rapport na de eerste 3 maanden"
          />
        </Link>
        <Link to="/" search={{ archief: 'Ontbreekt' }} className={tile}>
          <StatTile
            label="Archief ontbreekt ❌"
            value={whole(byArchief('Ontbreekt'))}
            caption="On hold of gestopt, zonder rapport"
            alert={byArchief('Ontbreekt') > 0}
          />
        </Link>
        <div className="rounded-xl border bg-card p-4 text-card-foreground shadow-xs">
          <p className="text-sm font-medium text-muted-foreground">
            Meta-toegang
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {META.map((m) => (
              <Link
                key={m}
                to="/"
                search={{ meta: m }}
                className="rounded-md p-1 hover:bg-muted"
              >
                <p
                  className={`text-2xl font-semibold tabular-nums ${m === 'Geblokkeerd' && byMeta(m) > 0 ? 'text-destructive' : ''}`}
                >
                  {whole(byMeta(m))}
                </p>
                <p className="text-xs text-muted-foreground">{m}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <Panel
          title="Status × archief"
          description="Klik op een getal om de lijst te filteren"
          className="min-w-[22rem] grow basis-[calc(60%-0.5rem)]"
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                {ARCHIEF.map((a) => (
                  <TableHead key={a} className="text-right">
                    {ARCHIEF_ICON[a]} {a}
                  </TableHead>
                ))}
                <TableHead className="text-right">Totaal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {STATUSES.map((s) => (
                <TableRow key={s}>
                  <TableCell className="font-medium whitespace-normal">
                    {s === 'Onbekend (geen ClickUp-kaart)' ? 'Onbekend' : s}
                  </TableCell>
                  {ARCHIEF.map((a) => {
                    const n = count((x) => x.status === s && x.archief === a)
                    return (
                      <TableCell key={a} className="text-right tabular-nums">
                        {n === 0 ? (
                          <span className="text-muted-foreground">0</span>
                        ) : (
                          <Link
                            to="/"
                            search={{ status: s, archief: a }}
                            className="font-medium underline-offset-4 hover:underline"
                          >
                            {whole(n)}
                          </Link>
                        )}
                      </TableCell>
                    )
                  })}
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {whole(byStatus(s))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>

        <Panel
          title="Wat nog moet gebeuren"
          description="Klik om de accounts te zien"
          className="min-w-[18rem] grow basis-[calc(40%-0.5rem)]"
        >
          <ul className="divide-y">
            {todo.map((t) => (
              <li key={t.title}>
                <Link
                  to="/"
                  search={t.search}
                  className="flex items-center gap-4 rounded-md px-2 py-3 hover:bg-muted"
                >
                  <span
                    className={`w-12 shrink-0 text-right text-2xl font-semibold tabular-nums ${t.n > 0 ? 'text-destructive' : 'text-muted-foreground'}`}
                  >
                    {whole(t.n)}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{t.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      Actie: {t.action}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel
        title="Alle accounts"
        description={`${whole(rows.length)} van ${whole(total)} accounts. Live eerst, daarna Onboarding, Coaching, On hold en Gestopt; binnen een status op naam.`}
        action={
          filtered ? (
            <Link
              to="/"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Filters wissen
            </Link>
          ) : undefined
        }
      >
        <div className="mb-4 flex flex-wrap gap-2">
          <Input
            aria-label="Zoek op klantnaam"
            placeholder="Zoek op klantnaam"
            className="w-56"
            defaultValue={search.q ?? ''}
            key={search.q ?? ''}
            onChange={(e) => set({ q: e.target.value || undefined })}
          />
          <Filter
            label="Status"
            value={search.status}
            options={[
              ...STATUSES,
              ...(search.status?.includes(',') ? [search.status] : []),
            ].map((s) => ({
              value: s,
              label: s.replace(',', ' + '),
            }))}
            onChange={(v) => set({ status: v })}
          />
          <Filter
            label="Archief"
            value={search.archief}
            options={ARCHIEF.map((s) => ({
              value: s,
              label: `${ARCHIEF_ICON[s]} ${s}`,
            }))}
            onChange={(v) => set({ archief: v })}
          />
          <Filter
            label="Media buyer"
            value={search.mb}
            options={[
              ...buyers.map((s) => ({ value: s, label: s })),
              { value: '__none', label: 'Geen media buyer' },
            ]}
            onChange={(v) => set({ mb: v })}
          />
          <Filter
            label="Meta-toegang"
            value={search.meta}
            options={META.map((s) => ({ value: s, label: s }))}
            onChange={(v) => set({ meta: v })}
          />
          <Filter
            label="GHL"
            value={search.ghl}
            options={[
              { value: 'ja', label: 'GHL: ja' },
              { value: 'nee', label: 'GHL: nee' },
            ]}
            onChange={(v) =>
              set({ ghl: v === 'ja' || v === 'nee' ? v : undefined })
            }
          />
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Klant</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Media buyer</TableHead>
                <TableHead>Archief</TableHead>
                <TableHead>Meta-toegang</TableHead>
                <TableHead>GHL</TableHead>
                <TableHead>Rapport</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Geen accounts met deze filters
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((a) => (
                  <TableRow
                    key={a.id}
                    className="cursor-pointer"
                    onClick={() => set({ account: a.id })}
                  >
                    <TableCell className="max-w-[18rem] truncate font-medium">
                      <button
                        type="button"
                        className="truncate text-left hover:underline"
                        onClick={(e) => {
                          e.stopPropagation()
                          set({ account: a.id })
                        }}
                      >
                        {a.klant}
                      </button>
                    </TableCell>
                    <TableCell>
                      {a.status === null ? (
                        DASH
                      ) : (
                        <StatusBadge
                          label={a.status}
                          color={toneOf(data.statusChoices, a.status)}
                        />
                      )}
                    </TableCell>
                    <TableCell>{a.mediaBuyer ?? DASH}</TableCell>
                    <TableCell title={a.archief ?? undefined}>
                      {a.archief === null ? (
                        DASH
                      ) : (
                        <span className="whitespace-nowrap">
                          {ARCHIEF_ICON[a.archief] ?? ''} {a.archief}
                        </span>
                      )}
                    </TableCell>
                    <TableCell
                      className={
                        a.metaToegang === 'Geblokkeerd'
                          ? 'text-destructive'
                          : undefined
                      }
                    >
                      {a.metaToegang ?? DASH}
                    </TableCell>
                    <TableCell>{a.ghl === null ? 'Nee' : 'Ja'}</TableCell>
                    <TableCell>
                      {a.rapport === null ? (
                        <span className="text-muted-foreground">{DASH}</span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          nativeButton={false}
                          render={
                            <a
                              href={a.rapport}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                            />
                          }
                        >
                          Open rapport
                          <ExternalLink />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Panel>

      <AccountSheet
        account={selected}
        weeks={data.weeks}
        statusColor={
          selected?.status ? toneOf(data.statusChoices, selected.status) : null
        }
        onClose={() => set({ account: undefined })}
      />
    </div>
  )
}

function Filter({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string | undefined
  options: Array<{ value: string; label: string }>
  onChange: (v: string | undefined) => void
}) {
  return (
    <OptionSelect
      label={label}
      value={value}
      options={options}
      onChange={onChange}
      allLabel={`${label}: alle`}
    />
  )
}

function AccountSheet({
  account,
  weeks,
  statusColor,
  onClose,
}: {
  account: Account | null
  weeks: Week[]
  statusColor: string | null
  onClose: () => void
}) {
  const own = account
    ? weeks
        .filter((w) => w.accountIds.includes(account.id))
        .sort((a, b) => (b.weekStart ?? '').localeCompare(a.weekStart ?? ''))
        .slice(0, 6)
    : []
  return (
    <Sheet
      open={account !== null}
      onOpenChange={(open) => (open ? null : onClose())}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {account === null ? null : (
          <>
            <SheetHeader>
              <SheetTitle>{account.klant}</SheetTitle>
              <SheetDescription>
                Account uit ClickUp › Delivery › Accounts Overzicht
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 px-4 pb-6">
              <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-3 text-sm">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  {account.status === null ? (
                    DASH
                  ) : (
                    <StatusBadge label={account.status} color={statusColor} />
                  )}
                </dd>
                <dt className="text-muted-foreground">Media buyer</dt>
                <dd>{account.mediaBuyer ?? DASH}</dd>
                <dt className="text-muted-foreground">Archief</dt>
                <dd>
                  {account.archief === null
                    ? DASH
                    : `${ARCHIEF_ICON[account.archief] ?? ''} ${account.archief}`}
                </dd>
                <dt className="text-muted-foreground">Archief reden</dt>
                <dd className="whitespace-pre-line">
                  {account.archiefReden ?? DASH}
                </dd>
                <dt className="text-muted-foreground">Meta-toegang</dt>
                <dd>{account.metaToegang ?? DASH}</dd>
                <dt className="text-muted-foreground">Meta-account</dt>
                <dd className="break-words">{account.metaAccount ?? DASH}</dd>
                <dt className="text-muted-foreground">GHL-subaccount</dt>
                <dd>{account.ghl ?? 'Niet gevonden'}</dd>
                <dt className="text-muted-foreground">Rapport</dt>
                <dd>
                  {account.rapport === null ? (
                    'Nog geen rapport'
                  ) : (
                    <a
                      href={account.rapport}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 underline underline-offset-4"
                    >
                      Open rapport <ExternalLink className="size-3.5" />
                    </a>
                  )}
                </dd>
              </dl>
              <div>
                <h3 className="mb-2 text-sm font-medium">
                  Laatste weekupdates
                </h3>
                {own.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nog geen weekupdates voor dit account.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {own.map((w) => (
                      <li key={w.id} className="rounded-lg border p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to="/weekupdate"
                            search={{ week: w.weekStart ?? undefined }}
                            className="font-medium underline-offset-4 hover:underline"
                          >
                            {w.week}
                          </Link>
                          <span
                            className={
                              w.cplVerschil === null
                                ? 'text-muted-foreground'
                                : w.cplVerschil > 20
                                  ? 'text-destructive'
                                  : w.cplVerschil < 0
                                    ? 'text-positive'
                                    : ''
                            }
                          >
                            CPL {pct(w.cplVerschil)}
                          </span>
                        </div>
                        <p className="mt-1 text-muted-foreground tabular-nums">
                          Spend {euro(w.spend)} · Leads {whole(w.leads)} ·
                          Kosten per lead {euro(w.kpl)}
                        </p>
                        {w.notitie === null ? null : (
                          <p className="mt-2 whitespace-pre-line">
                            {w.notitie}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
