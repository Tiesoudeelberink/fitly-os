import { useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import {
  FormattedDate,
  defineVisibility,
  isAuthorized,
  useCurrentUser,
} from '@softr/sdk'
import {
  ArrowUpRight,
  Calendar,
  CircleDashed,
  Hash,
  Link2,
  Type,
} from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import { RecordSheet, useRecordById } from '#/components/kit/record-sheet.tsx'
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'
import { PropertyRow } from '#/components/kit/inline-edit.tsx'
import { Metric, Unknown } from '#/components/ResultatenFormat.tsx'
import { loadRecord, toRow } from '#/server/resultaten.ts'
import type { Row } from '#/server/resultaten.ts'
import { itemsQuery as klantenReadQuery } from '#/server/klanten.ts'
import { KlantenRecordDrawer } from '#/components/KlantenDrawer.tsx'

/**
 * One resultaten record in a drawer over the list. Read-only: the figures come from FITLY OS and are
 * refreshed by a sync, so nothing here can be edited or deleted. An empty figure shows N/B.
 */

export function ResultatenDrawer({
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
      noun="resultaat"
      open={open}
      onOpenChange={onOpenChange}
    >
      {(found) => <RecordFields key={found.id} record={found} />}
    </RecordSheet>
  )
}

/** The same drawer opened by id, from this page or from another entity's view. */
export function ResultatenRecordDrawer({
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
    <ResultatenDrawer
      record={drawer.record}
      loading={drawer.loading}
      failed={drawer.failed}
      onRetry={drawer.onRetry}
      open={drawer.open}
      onOpenChange={drawer.onOpenChange}
    />
  )
}

function DateValue({ value }: { value: string | null }) {
  if (value === null) return <Unknown />
  return <FormattedDate value={value} dateStyle="medium" />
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
          {[record.klant?.label, record.periode?.label]
            .filter((part) => part !== undefined)
            .join(' · ') || 'Resultaat uit FITLY OS'}
        </SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-1 pb-4">
        <div className="-mx-2 space-y-6">
          <section className="space-y-2">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Periode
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
              <PropertyRow label="Periode" icon={<CircleDashed />}>
                <div className={value}>
                  {record.periode === null ? <Unknown /> : record.periode.label}
                </div>
              </PropertyRow>
              <PropertyRow label="Van" icon={<Calendar />}>
                <div className={value}>
                  <DateValue value={record.van} />
                </div>
              </PropertyRow>
              <PropertyRow label="Tot en met" icon={<Calendar />}>
                <div className={value}>
                  <DateValue value={record.totEnMet} />
                </div>
              </PropertyRow>
            </div>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Advertenties
            </p>
            <div className="space-y-0.5">
              <PropertyRow label="Spend" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.spend} kind="eur" />
                </div>
              </PropertyRow>
              <PropertyRow label="Meta-leads" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.metaLeads} kind="int" />
                </div>
              </PropertyRow>
              <PropertyRow label="CPL" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.cPL} kind="eur2" />
                </div>
              </PropertyRow>
              <PropertyRow label="CTR" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.cTR} kind="pct2" />
                </div>
              </PropertyRow>
              <PropertyRow label="Actieve ads" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.actieveAds} kind="int" />
                </div>
              </PropertyRow>
            </div>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Funnel (cohort van de periode)
            </p>
            <div className="space-y-0.5">
              <PropertyRow label="GHL-leads" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.gHLLeads} kind="int" />
                </div>
              </PropertyRow>
              <PropertyRow label="Open leads" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.openLeads} kind="int" />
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
              <PropertyRow label="No-shows" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.noShows} kind="int" />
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
              <PropertyRow label="Lead naar klant" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.leadNaarKlant} kind="pct1" />
                </div>
              </PropertyRow>
            </div>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Waarde
            </p>
            <div className="space-y-0.5">
              <PropertyRow label="Dealwaarde" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.dealwaarde} kind="eur" />
                </div>
              </PropertyRow>
              <PropertyRow label="Klanten zonder dealwaarde" icon={<Hash />}>
                <div className={value}>
                  <Metric value={record.klantenZonderDealwaarde} kind="int" />
                </div>
              </PropertyRow>
            </div>
            <p className="px-2 text-xs text-muted-foreground">
              Dealwaarde is geen ontvangen omzet.
            </p>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Bron
            </p>
            <div className="space-y-0.5">
              <PropertyRow label="Bron" icon={<Type />}>
                <div className="px-2 py-1 text-sm">
                  {record.bron === '' ? <Unknown /> : record.bron}
                </div>
              </PropertyRow>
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
