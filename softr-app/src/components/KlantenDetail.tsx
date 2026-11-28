import { useState } from 'react'
import type { ReactNode } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { toast } from 'sonner'
import { ConfirmDialog } from '#/components/kit/confirm-dialog.tsx'
import { fieldText } from '#/lib/field-text.ts'
import { linkId, linkLoader, linksOf } from '#/lib/field-values.ts'
import { FIELDS, removeItem, updateItem } from '#/server/klanten.ts'
import type {
  KlantResultaat,
  Loaded,
  Options,
  Patch,
} from '#/server/klanten.ts'
import {
  BronLine,
  DateOrNB,
  Euro,
  NB,
  Num,
  TextOrNB,
} from '#/components/KlantenValues.tsx'
import { PillSelect } from '#/components/kit/pill-select.tsx'
import { StatusBadge } from '#/components/kit/status-badge.tsx'
import { Panel } from '#/components/kit/panel.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/dialog.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu.tsx'
import { Field, FieldError, FieldLabel } from '#/components/ui/field.tsx'
import { SelectInput } from '#/components/fields/SelectInput.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { LinkedRecordPicker } from '#/components/fields/LinkedRecordPicker.tsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table.tsx'
import { ContentRecords } from '#/components/ContentRecords.tsx'
import { CreativesRecords } from '#/components/CreativesRecords.tsx'
import { KlantupdatesRecords } from '#/components/KlantupdatesRecords.tsx'
import { LeadmaandenRecords } from '#/components/LeadmaandenRecords.tsx'
import { LearningsRecords } from '#/components/LearningsRecords.tsx'
import { LogboekRecords } from '#/components/LogboekRecords.tsx'
import { TakenRecords } from '#/components/TakenRecords.tsx'
import { MoreHorizontal } from 'lucide-react'
import { Detail, DetailList } from '#/components/kit/detail.tsx'
import { Person } from '#/components/kit/person.tsx'

/**
 * One klant's page: a header with the Status and Risico badges, the panels that explain the risk (why,
 * the signals), the Contract panel, the klant's figures per Periode and then the related sections.
 * Managers edit Verlenging, Media buyer and Notities here. Its writes are the entity's own, from its
 * server module. An empty figure is unknown and reads N/B; a real 0 reads 0.
 *
 * The host — the record's own page — owns where the record comes from and what happens around it: it
 * reads the record, puts its own buttons in `toolbar`, and decides what follows a save or a delete.
 */

/** A record as the view reads it: as the datasource answers with it, with what its controls pick from. */
type Viewed = Loaded & { options: Options }

/** The Periode rows in the order a person reads them. */
const PERIODEN = ['7 dagen', '30 dagen', 'Lifetime']

/** A long text as its non-empty lines. */
function linesOf(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

/** A signal line, split into its level ("hoog:", "middel:", "info:") and its text. */
function signalOf(line: string): {
  level: 'hoog' | 'middel' | 'info' | null
  text: string
} {
  const match = /^(hoog|middel|info):\s*(.*)$/i.exec(line)
  if (match === null) return { level: null, text: line }
  const level = (match[1] ?? '').toLowerCase()
  return {
    level: level === 'hoog' || level === 'middel' ? level : 'info',
    text: match[2] ?? '',
  }
}

export function KlantenDetail({
  record,
  resultaten,
  toolbar,
  onSaved,
  onChanged,
  onDeleted,
  canEdit = true,
  canDelete = true,
}: {
  record: Viewed
  /** The klant's figures per Periode, read through the Resultaten module. */
  resultaten: KlantResultaat[]
  /** The host's own buttons in the bar, left of Edit and the ⋯ menu: a way back, a previous and a next. */
  toolbar?: ReactNode
  /** The status as it changes, before its write lands, and again with the old one when the write fails. */
  onSaved?: (patch: Patch) => void
  /** After a save landed: the host reads the record again. */
  onChanged: () => void | Promise<void>
  /** After Delete: the record is gone, so the host moves on. */
  onDeleted: () => void | Promise<void>
  /** False for a visitor whose groups may not edit: Edit is hidden and the status cannot change. */
  canEdit?: boolean
  /** False for a visitor whose groups may not delete: Delete is hidden. */
  canDelete?: boolean
}) {
  const title = fieldText(record.fields[FIELDS.title.name])
  const risico = linksOf(record.fields['risico'])[0] ?? null
  const risicoChoice =
    risico === null
      ? undefined
      : record.options.risico?.find((entry) => entry.id === risico.id)
  const verlenging = linksOf(record.fields['verlenging'])[0] ?? null
  const verlengingChoice =
    verlenging === null
      ? undefined
      : record.options.verlenging?.find((entry) => entry.id === verlenging.id)
  const type = linksOf(record.fields['type'])[0] ?? null
  const typeChoice =
    type === null
      ? undefined
      : record.options.type?.find((entry) => entry.id === type.id)
  const redenen = linesOf(fieldText(record.fields['risicoRedenen']))
  const gaten = linesOf(fieldText(record.fields['datagaten']))
  const signalen = linesOf(fieldText(record.fields['signalen'])).map(signalOf)
  const notities = fieldText(record.fields['notities'])
  const driveMap = fieldText(record.fields['driveMap'])
  const metaDate =
    typeof record.fields['metaDataTM'] === 'string'
      ? record.fields['metaDataTM']
      : null
  const ghlDate =
    typeof record.fields['gHLDataTM'] === 'string'
      ? record.fields['gHLDataTM']
      : null
  const score =
    typeof record.fields['risicoscore'] === 'number'
      ? record.fields['risicoscore']
      : null
  const rows = [...resultaten].sort((a, b) => {
    const left = PERIODEN.indexOf(a.periode)
    const right = PERIODEN.indexOf(b.periode)
    return (
      (left === -1 ? PERIODEN.length : left) -
      (right === -1 ? PERIODEN.length : right)
    )
  })

  return (
    <div className="space-y-6">
      <div className="flex min-h-10 items-center justify-end gap-2 border-b">
        {toolbar}
        <div className="flex items-center gap-1">
          {canEdit && <EditDialog record={record} onChanged={onChanged} />}
          {canDelete && <DeleteMenu record={record} onDeleted={onDeleted} />}
        </div>
      </div>

      {/* One box for the header and the grid, so they share both edges. The grid counts its columns by this box. */}
      <div className="@container space-y-6">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {FIELDS.status && (
              <StatusSelect
                record={record}
                readOnly={!canEdit}
                onSaved={onSaved}
                onChanged={onChanged}
              />
            )}
            {risico === null ? null : (
              <StatusBadge
                label={`Risico: ${risico.label}`}
                color={risicoChoice?.color}
              />
            )}
            <span className="text-sm text-muted-foreground">
              Risicoscore <Num value={score} />
            </span>
          </div>
          <BronLine date={metaDate} />
        </header>

        <div className="grid gap-6 @2xl:grid-cols-[1fr_20rem]">
          <div className="min-w-0 space-y-6">
            <Panel title="Waarom dit risico">
              <div className="space-y-3">
                {redenen.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Geen redenen vastgelegd.
                  </p>
                ) : (
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {redenen.map((line, index) => (
                      <li key={`${index}-${line}`}>{line}</li>
                    ))}
                  </ul>
                )}
                <div className="space-y-1 border-t pt-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Onbekend
                  </p>
                  {gaten.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Geen datagaten bekend.
                    </p>
                  ) : (
                    <ul className="list-disc space-y-1 pl-5 text-sm">
                      {gaten.map((line, index) => (
                        <li key={`${index}-${line}`}>{line}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </Panel>

            <Panel title="Signalen">
              <div className="space-y-3">
                {signalen.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Geen signalen vastgelegd.
                  </p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {signalen.map((signal, index) => (
                      <li
                        key={`${index}-${signal.text}`}
                        className={
                          signal.level === 'hoog'
                            ? 'text-destructive'
                            : signal.level === 'info'
                              ? 'text-muted-foreground'
                              : undefined
                        }
                      >
                        {signal.level === null ? null : (
                          <span className="mr-2 text-xs font-medium uppercase tracking-wide">
                            {signal.level}
                          </span>
                        )}
                        {signal.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>

            <Panel
              title="Resultaten"
              description="Cijfers uit FITLY OS per periode"
            >
              <div className="space-y-3">
                {rows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nog geen resultaten voor deze klant.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Periode</TableHead>
                        <TableHead className="text-right">Spend</TableHead>
                        <TableHead className="text-right">Meta-leads</TableHead>
                        <TableHead className="text-right">CPL</TableHead>
                        <TableHead className="text-right">GHL-leads</TableHead>
                        <TableHead className="text-right">Intakes</TableHead>
                        <TableHead className="text-right">Klanten</TableHead>
                        <TableHead className="text-right">
                          Kosten per klant
                        </TableHead>
                        <TableHead className="text-right">Dealwaarde</TableHead>
                        <TableHead className="text-right">Open leads</TableHead>
                        <TableHead>Bron</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="font-medium">
                            {row.periode === '' ? <NB /> : row.periode}
                          </TableCell>
                          <TableCell className="text-right">
                            <Euro value={row.spend} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Num value={row.metaLeads} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Euro value={row.cPL} decimals={2} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Num value={row.gHLLeads} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Num value={row.intakes} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Num value={row.klanten} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Euro value={row.kostenPerKlant} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Euro value={row.dealwaarde} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Num value={row.openLeads} />
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            <TextOrNB value={row.bron} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </Panel>

            <ContentRecords recordId={record.id} title={title} via="klant" />
            <CreativesRecords recordId={record.id} title={title} via="klant" />
            <KlantupdatesRecords
              recordId={record.id}
              title={title}
              via="klant"
            />
            <LeadmaandenRecords
              recordId={record.id}
              title={title}
              via="klant"
            />
            <LearningsRecords recordId={record.id} title={title} via="klant" />
            <LogboekRecords recordId={record.id} title={title} via="klant" />
            <TakenRecords recordId={record.id} title={title} via="klant" />
          </div>

          <aside className="space-y-6">
            <Panel title="Contract">
              <DetailList columns={1} container>
                <Detail label="Contract start">
                  <dd className="text-sm">
                    <DateOrNB
                      value={fieldText(record.fields['contractStart']) || null}
                    />
                  </dd>
                </Detail>
                <Detail label="Contract eind">
                  <dd className="text-sm">
                    <DateOrNB
                      value={fieldText(record.fields['contractEind']) || null}
                    />
                  </dd>
                </Detail>
                <Detail label="Contractwaarde">
                  <dd className="text-sm">
                    <Euro
                      value={
                        typeof record.fields['contractwaarde'] === 'number'
                          ? record.fields['contractwaarde']
                          : null
                      }
                    />
                  </dd>
                </Detail>
                <Detail label="Adbudget">
                  <dd className="text-sm">
                    <Euro
                      value={
                        typeof record.fields['adbudget'] === 'number'
                          ? record.fields['adbudget']
                          : null
                      }
                    />
                  </dd>
                </Detail>
                <Detail label="Standaard dealwaarde">
                  <dd className="text-sm">
                    <Euro
                      value={
                        typeof record.fields['standaardDealwaarde'] === 'number'
                          ? record.fields['standaardDealwaarde']
                          : null
                      }
                    />
                  </dd>
                </Detail>
                <Detail label="Garantie">
                  <dd className="text-sm">
                    <TextOrNB value={fieldText(record.fields['garantie'])} />
                  </dd>
                </Detail>
                <Detail label="Aanbod">
                  <dd className="text-sm">
                    <TextOrNB value={fieldText(record.fields['aanbod'])} />
                  </dd>
                </Detail>
                <Detail label="Verlenging">
                  <dd className="text-sm">
                    {verlenging === null ? (
                      <NB />
                    ) : (
                      <StatusBadge
                        label={verlenging.label}
                        color={verlengingChoice?.color}
                      />
                    )}
                  </dd>
                </Detail>
              </DetailList>
            </Panel>

            <Panel title="Klantgegevens">
              <DetailList columns={1} container>
                <Detail label="Type">
                  <dd className="text-sm">
                    {type === null ? (
                      <NB />
                    ) : (
                      <StatusBadge
                        label={type.label}
                        color={typeChoice?.color}
                      />
                    )}
                  </dd>
                </Detail>
                <Detail label="Plaats">
                  <dd className="text-sm">
                    <TextOrNB value={fieldText(record.fields['plaats'])} />
                  </dd>
                </Detail>
                <Detail label="Media buyer">
                  <dd className="text-sm">
                    {fieldText(record.fields['mediaBuyer']) === '' ? (
                      <NB />
                    ) : (
                      <Person name={fieldText(record.fields['mediaBuyer'])} />
                    )}
                  </dd>
                </Detail>
                <Detail label="Meta data t/m">
                  <dd className="text-sm">
                    <DateOrNB value={metaDate} />
                  </dd>
                </Detail>
                <Detail label="GHL data t/m">
                  <dd className="text-sm">
                    <DateOrNB value={ghlDate} />
                  </dd>
                </Detail>
                <Detail label="Drive-map">
                  <dd className="text-sm">
                    {driveMap === '' ? (
                      <NB />
                    ) : (
                      <a
                        href={driveMap}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all underline underline-offset-4 hover:text-primary"
                      >
                        {driveMap}
                      </a>
                    )}
                  </dd>
                </Detail>
                <Detail label="Notities">
                  <dd className="whitespace-pre-wrap text-sm">
                    {notities.trim() === '' ? (
                      <span className="text-muted-foreground">
                        Nog geen notities.
                      </span>
                    ) : (
                      notities
                    )}
                  </dd>
                </Detail>
              </DetailList>
            </Panel>
          </aside>
        </div>
      </div>
    </div>
  )
}

/**
 * The status beside the heading, saving the moment it changes and going back on failure, as the drawer's
 * does. Read-only, it is the badge alone: for a visitor who may not edit.
 */
function StatusSelect({
  record,
  readOnly = false,
  onSaved,
  onChanged,
}: {
  record: Viewed
  readOnly?: boolean
  onSaved?: (patch: Patch) => void
  onChanged: () => void | Promise<void>
}) {
  const put = useServerFn(updateItem)
  const saved = FIELDS.status ? linkId(record.fields[FIELDS.status.name]) : null
  const [status, setStatus] = useState(saved)
  // A new read of the record, as after Edit, shows its status here.
  const [seen, setSeen] = useState(saved)
  if (saved !== seen) {
    setSeen(saved)
    setStatus(saved)
  }
  const [pending, setPending] = useState(false)
  const column = record.options.status?.find((entry) => entry.id === status)

  async function change(next: string | null) {
    if (!FIELDS.status || next === null || next === status) return
    const previous = status
    setStatus(next)
    onSaved?.({ status: next })
    setPending(true)
    try {
      await put({ data: { recordId: record.id, status: next } })
    } catch {
      setStatus(previous)
      onSaved?.({ status: previous })
      toast.error('Kon de status niet opslaan')
      return
    } finally {
      setPending(false)
    }
    await onChanged()
  }

  // A choice deleted in Studio since reads as the label the record holds.
  const label =
    column?.label ??
    (FIELDS.status ? fieldText(record.fields[FIELDS.status.name]) : '')
  if (readOnly)
    return label === '' ? null : (
      <StatusBadge label={label} color={column?.color} />
    )
  return (
    <PillSelect
      label="Status"
      value={status}
      choices={record.options.status ?? []}
      disabled={pending}
      onChange={(next) => void change(next?.id ?? null)}
    />
  )
}

/** Delete behind a menu and a confirmation, then the host moves on, since there is nothing left to show. */
function DeleteMenu({
  record,
  onDeleted,
}: {
  record: Viewed
  onDeleted: () => void | Promise<void>
}) {
  const remove = useServerFn(removeItem)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const title = fieldText(record.fields[FIELDS.title.name])

  async function confirmDelete() {
    setDeleting(true)
    try {
      await remove({ data: { recordId: record.id } })
      toast('Verwijderd')
      await onDeleted()
    } catch {
      toast.error('Kon deze klant niet verwijderen')
      setDeleting(false)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label="Meer acties" />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            variant="destructive"
            disabled={deleting}
            onClick={() => setConfirming(true)}
          >
            {deleting ? 'Verwijderen…' : 'Verwijderen'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Deze klant verwijderen?"
        description={`“${title === '' ? 'Zonder naam' : title}” en alles wat eraan hangt wordt verwijderd. Dit kan niet ongedaan worden gemaakt.`}
        pending={deleting}
        onConfirm={() => void confirmDelete()}
      />
    </>
  )
}

/** Managers edit Verlenging, Media buyer and Notities; the synced figures are not edited here. */
function EditDialog({
  record,
  onChanged,
}: {
  record: Viewed
  onChanged: () => void | Promise<void>
}) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        Bewerken
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Klant bewerken</DialogTitle>
        </DialogHeader>
        {/* Mounted only while open, so every opening starts from the record as the host last read it. */}
        {open && (
          <EditForm
            record={record}
            onChanged={onChanged}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function EditForm({
  record,
  onChanged,
  onDone,
}: {
  record: Viewed
  onChanged: () => void | Promise<void>
  onDone: () => void
}) {
  const save = useServerFn(updateItem)
  const options = record.options
  const [mediaBuyer, setMediaBuyer] = useState<{
    id: string
    label: string
  } | null>(linksOf(record.fields['mediaBuyer'])[0] ?? null)
  const [verlenging, setVerlenging] = useState<{
    id: string
    label: string
  } | null>(linksOf(record.fields['verlenging'])[0] ?? null)
  const [notities, setNotities] = useState(fieldText(record.fields['notities']))
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setErrorMsg('')
    try {
      await save({
        data: {
          recordId: record.id,
          verlenging: verlenging === null ? null : verlenging.id,
          mediaBuyer: mediaBuyer === null ? null : mediaBuyer.id,
          notities,
        },
      })
      onDone()
      toast('Opgeslagen')
      await onChanged()
    } catch (err) {
      // A refusal of the app's own checks is written for the visitor, so it shows. An SDK failure starts with
      // "datasource " and is for developers: the visitor reads a plain line, and the console keeps the cause.
      console.error(err)
      const message = err instanceof Error ? err.message : ''
      setErrorMsg(
        message === '' || message.startsWith('datasource ')
          ? 'Kon deze klant niet opslaan. Probeer het opnieuw.'
          : message,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit} noValidate>
      <Field>
        <FieldLabel htmlFor="item-verlenging">Verlenging</FieldLabel>
        <SelectInput
          id="item-verlenging"
          value={verlenging?.id ?? ''}
          options={options.verlenging ?? []}
          placeholder="Geen"
          onChange={(next) =>
            setVerlenging(
              (options.verlenging ?? []).find((choice) => choice.id === next) ??
                null,
            )
          }
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="item-mediaBuyer">Media buyer</FieldLabel>
        <LinkedRecordPicker
          id="item-mediaBuyer"
          multiple={false}
          searchable
          value={mediaBuyer === null ? [] : [mediaBuyer]}
          load={linkLoader(options.mediaBuyer)}
          onChange={(next) => setMediaBuyer(next[0] ?? null)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="item-notities">Notities</FieldLabel>
        <Textarea
          id="item-notities"
          value={notities}
          rows={4}
          onChange={(event) => setNotities(event.target.value)}
        />
      </Field>
      <FieldError>{errorMsg}</FieldError>
      <DialogFooter>
        <Button type="submit" disabled={saving}>
          {saving ? 'Opslaan…' : 'Opslaan'}
        </Button>
      </DialogFooter>
    </form>
  )
}
