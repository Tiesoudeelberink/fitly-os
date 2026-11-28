import { useServerFn } from '@tanstack/react-start'
import { FormattedDate } from '@softr/sdk'
import { Figure } from '#/components/CreativesFigures.tsx'
import { Detail, DetailList } from '#/components/kit/detail.tsx'
import { RecordSheet, useRecordById } from '#/components/kit/record-sheet.tsx'
import { StatusBadge } from '#/components/kit/status-badge.tsx'
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'
import { ContentRecords } from '#/components/ContentRecords.tsx'
import { LogboekRecords } from '#/components/LogboekRecords.tsx'
import { loadOptions, loadRecord, toRow } from '#/server/creatives.ts'
import type { Options, Row } from '#/server/creatives.ts'

/**
 * One creative in a drawer over the list. Read-only: the data comes from FITLY OS, so nothing here
 * edits, adds or deletes. Content and Logboek rows linked through Advertentie are mounted below.
 */

export function CreativesDrawer({
  record,
  loading = false,
  failed = false,
  onRetry,
  options = {},
  open,
  onOpenChange,
}: {
  /** The record the URL names; null when the id matches no row. */
  record: Row | null
  loading?: boolean
  failed?: boolean
  onRetry?: () => void
  /** The choices with their colours, loaded by the page. */
  options?: Options
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <RecordSheet
      record={record}
      loading={loading}
      failed={failed}
      onRetry={onRetry}
      noun="creative"
      open={open}
      onOpenChange={onOpenChange}
    >
      {(found) => (
        <RecordFields key={found.id} record={found} options={options} />
      )}
    </RecordSheet>
  )
}

/** The same drawer opened by id from another entity's view. It reads its own record. */
export function CreativesRecordDrawer({
  recordId,
  onClose,
}: {
  recordId: string | null
  onClose: (changed: boolean) => void
}) {
  const load = useServerFn(loadRecord)
  const loadPickerRows = useServerFn(loadOptions)
  const drawer = useRecordById<Row, Options>({
    recordId,
    load: (id) =>
      load({ data: { recordId: id } }).then((record) =>
        record === null ? null : toRow(record),
      ),
    loadOptions: loadPickerRows,
    onClose,
  })
  return (
    <CreativesDrawer
      record={drawer.record}
      loading={drawer.loading}
      failed={drawer.failed}
      onRetry={drawer.onRetry}
      options={drawer.options}
      open={drawer.open}
      onOpenChange={drawer.onOpenChange}
    />
  )
}

function Text({ value }: { value: string }) {
  if (value === '')
    return <dd className="text-sm text-muted-foreground">N/B</dd>
  return <dd className="text-sm whitespace-pre-wrap">{value}</dd>
}

function Num({
  value,
  kind,
}: {
  value: number | null
  kind: 'money' | 'cpl' | 'count' | 'percent'
}) {
  return (
    <dd className="text-sm tabular-nums">
      <Figure value={value} kind={kind} />
    </dd>
  )
}

function RecordFields({ record, options }: { record: Row; options: Options }) {
  const statusColor = options.status?.find(
    (choice) => choice.id === record.status,
  )?.color
  const adviesColor = options.advies?.find(
    (choice) => choice.id === record.advies?.id,
  )?.color
  return (
    <>
      <SheetHeader className="pr-14">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {record.statusLabel !== '' && (
            <StatusBadge label={record.statusLabel} color={statusColor} />
          )}
          {record.vorm !== null && (
            <StatusBadge
              label={record.vorm.label}
              color={
                options.vorm?.find((choice) => choice.id === record.vorm?.id)
                  ?.color
              }
            />
          )}
          {record.getest && <StatusBadge label="Getest" />}
        </div>
        <SheetTitle>
          {record.title === '' ? 'Zonder naam' : record.title}
        </SheetTitle>
        <SheetDescription className="text-xs">
          {record.klant?.label ?? 'Geen klant gekoppeld'}
        </SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-6 overflow-x-hidden overflow-y-auto px-4 pb-4">
        <section className="space-y-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Advertentie
          </p>
          <DetailList columns={1}>
            <Detail label="Headline">
              <Text value={record.headline} />
            </Detail>
            <Detail label="Hook">
              {record.hook === '' ? (
                <dd className="text-sm text-muted-foreground">N/B</dd>
              ) : (
                <dd>
                  <blockquote className="border-l-2 pl-3 text-sm italic whitespace-pre-wrap">
                    {record.hook}
                  </blockquote>
                </dd>
              )}
            </Detail>
            <Detail label="Tekst">
              <Text value={record.tekst} />
            </Detail>
          </DetailList>
          <DetailList columns={2}>
            <Detail label="Knop">
              <Text value={record.knop} />
            </Detail>
            <Detail label="Bestemming">
              <Text value={record.bestemming} />
            </Detail>
            <Detail label="Campagne">
              <Text value={record.campagne} />
            </Detail>
            <Detail label="Gestart">
              {record.gestart === null ? (
                <dd className="text-sm text-muted-foreground">N/B</dd>
              ) : (
                <dd className="text-sm">
                  <FormattedDate value={record.gestart} dateStyle="medium" />
                </dd>
              )}
            </Detail>
            <Detail label="Meta-ad-ID">
              <Text value={record.metaAdID} />
            </Detail>
          </DetailList>
        </section>
        <section className="space-y-3 border-t pt-6">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Cijfers (lifetime)
          </p>
          <DetailList columns={2}>
            <Detail label="Spend">
              <Num value={record.spend} kind="money" />
            </Detail>
            <Detail label="Meta-leads">
              <Num value={record.metaLeads} kind="count" />
            </Detail>
            <Detail label="CPL">
              <Num value={record.cPL} kind="cpl" />
            </Detail>
            <Detail label="CTR">
              <Num value={record.cTR} kind="percent" />
            </Detail>
            <Detail label="GHL-leads">
              <Num value={record.gHLLeads} kind="count" />
            </Detail>
            <Detail label="Intakes">
              <Num value={record.intakes} kind="count" />
            </Detail>
            <Detail label="Klanten">
              <Num value={record.klanten} kind="count" />
            </Detail>
            <Detail label="Kosten per klant">
              <Num value={record.kostenPerKlant} kind="money" />
            </Detail>
            <Detail label="Dealwaarde">
              <Num value={record.dealwaarde} kind="money" />
            </Detail>
          </DetailList>
        </section>
        <section className="space-y-3 border-t pt-6">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Advies
          </p>
          <DetailList columns={1}>
            <Detail label="Advies">
              {record.advies === null ? (
                <dd className="text-sm text-muted-foreground">N/B</dd>
              ) : (
                <dd>
                  <StatusBadge
                    label={record.advies.label}
                    color={adviesColor}
                  />
                </dd>
              )}
            </Detail>
            <Detail label="Reden">
              <Text value={record.adviesReden} />
            </Detail>
          </DetailList>
          <p className="text-xs text-muted-foreground">
            Advies is een suggestie, het wijzigt niets in Meta.
          </p>
        </section>
        <ContentRecords
          recordId={record.id}
          title={record.title}
          via="advertentie"
        />
        <LogboekRecords
          recordId={record.id}
          title={record.title}
          via="advertentie"
        />
      </div>
    </>
  )
}
