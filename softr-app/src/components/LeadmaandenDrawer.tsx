import { useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import {
  FormattedDate,
  defineVisibility,
  isAuthorized,
  useCurrentUser,
} from '@softr/sdk'
import { ArrowUpRight, Calendar, Hash, Link2 } from 'lucide-react'
import { Badge } from '#/components/ui/badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { RecordSheet, useRecordById } from '#/components/kit/record-sheet.tsx'
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'
import { PropertyRow } from '#/components/kit/inline-edit.tsx'
import { Metric, Unknown } from '#/components/ResultatenFormat.tsx'
import { loadRecord, toRow } from '#/server/leadmaanden.ts'
import type { Row } from '#/server/leadmaanden.ts'
import { itemsQuery as klantenReadQuery } from '#/server/klanten.ts'
import { KlantenRecordDrawer } from '#/components/KlantenDrawer.tsx'

/**
 * One leadmaand in a drawer over the list. Read-only: the figures come from FITLY OS and are refreshed
 * by a sync. An empty figure shows N/B.
 */

export function LeadmaandenDrawer({
  record,
  loading = false,
  failed = false,
  onRetry,
  open,
  onOpenChange,
}: {
  /** The record the URL names; null when the id matches no row. */
  record: Row | null
  loading?: boolean
  failed?: boolean
  onRetry?: () => void
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <RecordSheet
      record={record}
      loading={loading}
      failed={failed}
      onRetry={onRetry}
      noun="leadmaand"
      open={open}
      onOpenChange={onOpenChange}
    >
      {(found) => <RecordFields key={found.id} record={found} />}
    </RecordSheet>
  )
}

/** The same drawer opened by id, from this page or from another entity's view. */
export function LeadmaandenRecordDrawer({
  recordId,
  onClose,
}: {
  recordId: string | null
  /** Called when the drawer closes. */
  onClose: (changed: boolean) => void
}) {
  const load = useServerFn(loadRecord)
  const drawer = useRecordById<Row, Record<string, never>>({
    recordId,
    load: (id) =>
      load({ data: { recordId: id } }).then((found) =>
        found === null ? null : toRow(found),
      ),
    loadOptions: () => Promise.resolve({}),
    onClose,
  })
  return (
    <LeadmaandenDrawer
      record={drawer.record}
      loading={drawer.loading}
      failed={drawer.failed}
      onRetry={drawer.onRetry}
      open={drawer.open}
      onOpenChange={drawer.onOpenChange}
    />
  )
}

function RecordFields({ record }: { record: Row }) {
  const [openKlant, setOpenKlant] = useState<string | null>(null)
  const readsKlanten = isAuthorized(
    defineVisibility(klantenReadQuery.permissions),
    { user: useCurrentUser() },
  )
  const value = 'px-2 py-1 text-sm tabular-nums'
  return (
    <>
      <SheetHeader className="pr-14">
        <SheetTitle>
          {record.title === '' ? 'Zonder naam' : record.title}
        </SheetTitle>
        <SheetDescription className="text-xs">
          {record.lopendeMaand
            ? 'Lopende maand: nog niet compleet, recente leads kunnen nog klant worden.'
            : 'Funnel per maand uit FITLY OS'}
        </SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-1 pb-4">
        <div className="-mx-2 space-y-6">
          <section className="space-y-2">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Maand
            </p>
            <div className="space-y-0.5">
              <PropertyRow label="Klant" icon={<Link2 />}>
                <div className="flex items-center gap-1 px-2 py-1 text-sm">
                  {record.klant === null ? (
                    <Unknown />
                  ) : (
                    <span>{record.klant.label}</span>
                  )}
                  {record.klant !== null && readsKlanten ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Open klant"
                      onClick={() => setOpenKlant(record.klant?.id ?? null)}
                    >
                      <ArrowUpRight />
                    </Button>
                  ) : null}
                </div>
                <KlantenRecordDrawer
                  recordId={openKlant}
                  onClose={() => setOpenKlant(null)}
                />
              </PropertyRow>
              <PropertyRow label="Maand" icon={<Calendar />}>
                <div className={value}>
                  {record.maand === null ? (
                    <Unknown />
                  ) : (
                    <FormattedDate value={record.maand} dateStyle="medium" />
                  )}
                </div>
              </PropertyRow>
              <PropertyRow label="Lopende maand" icon={<Calendar />}>
                <div className="px-2 py-1 text-sm">
                  {record.lopendeMaand ? (
                    <Badge variant="outline">lopende maand</Badge>
                  ) : (
                    'Nee'
                  )}
                </div>
              </PropertyRow>
            </div>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Funnel
            </p>
            <div className="space-y-0.5">
              <PropertyRow label="Spend" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.spend} kind="eur" />
                </div>
              </PropertyRow>
              <PropertyRow label="Leads" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.leads} kind="int" />
                </div>
              </PropertyRow>
              <PropertyRow label="Intakes" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.intakes} kind="int" />
                </div>
              </PropertyRow>
              <PropertyRow label="Shows" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.shows} kind="int" />
                </div>
              </PropertyRow>
              <PropertyRow label="Klanten" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.klanten} kind="int" />
                </div>
              </PropertyRow>
              <PropertyRow label="Kosten per klant" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.kostenPerKlant} kind="eur" />
                </div>
              </PropertyRow>
              <PropertyRow label="Lead → klant" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.leadNaarKlant} kind="pct1" />
                </div>
              </PropertyRow>
            </div>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Bron
            </p>
            <div className="space-y-0.5">
              <PropertyRow label="Laatst gesynct" icon={<Calendar />}>
                <div className="px-2 py-1 text-sm">
                  {record.lastModified === null ? (
                    <Unknown />
                  ) : (
                    <FormattedDate value={record.lastModified} time />
                  )}
                </div>
              </PropertyRow>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
