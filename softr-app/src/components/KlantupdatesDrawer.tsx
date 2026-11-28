import { useState } from 'react'
import type { ReactNode } from 'react'
import { useServerFn } from '@tanstack/react-start'
import {
  defineVisibility,
  formatDate,
  formatDateTime,
  isAuthorized,
  useCurrentUser,
  useFormatting,
} from '@softr/sdk'
import { toast } from 'sonner'
import { ConfirmDialog } from '#/components/kit/confirm-dialog.tsx'
import { LocaleText } from '#/components/kit/locale-text.tsx'
import {
  FIELDS,
  STATUS_VERSTUURD,
  loadOptions,
  loadRecord,
  markAsSent,
  removeItem,
  toRow,
  updateItem,
} from '#/server/klantupdates.ts'
import type { Options, Patch, Row } from '#/server/klantupdates.ts'
import { Button } from '#/components/ui/button.tsx'
import { FieldError } from '#/components/ui/field.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu.tsx'
import { PillSelect } from '#/components/kit/pill-select.tsx'
import { RecordSheet, useRecordById } from '#/components/kit/record-sheet.tsx'
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'
import {
  ArrowUpRight,
  Calendar,
  CheckCheck,
  Copy,
  Link2,
  MoreHorizontal,
} from 'lucide-react'
import {
  InlineDate,
  InlineLink,
  InlineText,
  PropertyRow,
  SaveIndicator,
  useFieldSaves,
} from '#/components/kit/inline-edit.tsx'
import { ReadOnlyValue } from '#/components/fields/ReadOnlyValue.tsx'
import { itemsQuery as klantenReadQuery } from '#/server/klanten.ts'
import { KlantenRecordDrawer } from '#/components/KlantenDrawer.tsx'

/**
 * One record in a drawer over the list, every field its own control saving on its own: typed values on
 * blur (Enter saves the title, Escape puts it back), choices, ratings and dates on change. Each save is optimistic —
 * `onSaved` fires before the write so the page's override map moves the drawer and the row together,
 * and fires again with the old value if the write fails.
 *
 * Delete confirms through AlertDialog, closes the drawer first, then removes the record and tells the
 * page, so nobody is left looking at a record that no longer exists.
 *
 * Every read and write is the entity's own, from its server module: the drawer holds no query or
 * mutation of its own.
 */

export function KlantupdatesDrawer({
  record,
  loading = false,
  failed = false,
  onRetry,
  options = {},
  open,
  onOpenChange,
  onSaved,
  onDeleted,
  children,
  canEdit = true,
  canDelete = true,
}: {
  /** The record the URL names, merged with the page's overrides; null when the id matches no row. */
  record: Row | null
  /** True while a record opened by id is still being read, before it is known to exist. */
  loading?: boolean
  /** True when the read of a record opened by id did not complete. */
  failed?: boolean
  /** Reads the record again after a failed read. */
  onRetry?: () => void
  /** What each choice and linked field picks from, loaded by the page. */
  options?: Options
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The page writes the patch into its override map, keyed by record id. */
  onSaved: (recordId: string, patch: Patch) => void
  /** The page refreshes its loader. */
  onDeleted: (recordId: string) => void | Promise<void>
  /** Rows the page shows above the fields, such as a timeline's dates, which the page saves itself. */
  children?: ReactNode
  /** False for a visitor whose groups may not edit: Edit is hidden and the status cannot change. */
  canEdit?: boolean
  /** False for a visitor whose groups may not delete: Delete is hidden. */
  canDelete?: boolean
}) {
  return (
    <RecordSheet
      record={record}
      loading={loading}
      failed={failed}
      onRetry={onRetry}
      noun="update"
      open={open}
      onOpenChange={onOpenChange}
    >
      {(found) => (
        // Keyed by id so the drafts start over when the drawer opens on another record.
        <RecordFields
          key={found.id}
          record={found}
          options={options}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
          onDeleted={onDeleted}
          canEdit={canEdit}
          canDelete={canDelete}
        >
          {children}
        </RecordFields>
      )}
    </RecordSheet>
  )
}

/**
 * The same drawer opened by id from another entity's view — a company's deal, a deal's company — over
 * whatever is already open. It reads its own record, so the view that opens it needs no row of this
 * table, and it stacks over that view's own drawer when there is one.
 */
export function KlantupdatesRecordDrawer({
  recordId,
  onClose,
  canEdit = true,
  canDelete = true,
}: {
  recordId: string | null
  /** Called when the drawer closes, with whether anything was saved or deleted while it was open. */
  onClose: (changed: boolean) => void
  /** False for a visitor whose groups may not edit: Edit is hidden and the status cannot change. */
  canEdit?: boolean
  /** False for a visitor whose groups may not delete: Delete is hidden. */
  canDelete?: boolean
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
    <KlantupdatesDrawer {...drawer} canEdit={canEdit} canDelete={canDelete} />
  )
}

function RecordFields({
  record,
  options = {},
  onOpenChange,
  onSaved,
  onDeleted,
  children,
  canEdit = true,
  canDelete = true,
}: {
  record: Row
  options?: Options
  onOpenChange: (open: boolean) => void
  onSaved: (recordId: string, patch: Patch) => void
  onDeleted: (recordId: string) => void | Promise<void>
  children?: ReactNode
  /** False for a visitor whose groups may not edit: Edit is hidden and the status cannot change. */
  canEdit?: boolean
  /** False for a visitor whose groups may not delete: Delete is hidden. */
  canDelete?: boolean
}) {
  const put = useServerFn(updateItem)
  const sendMark = useServerFn(markAsSent)
  const remove = useServerFn(removeItem)
  const formatting = useFormatting()
  // The last value each field saved, held here rather than read off `record`: the page's rows only move
  // once it merges the `onSaved` patch, and a control that read the loader's value would snap back the
  // moment its own save landed.
  const [saved, setSaved] = useState({
    title: record.title,
    tekst: record.tekst,
  })
  const [status, setStatus] = useState(record.status)
  const [title, setTitle] = useState(record.title)
  const [klant, setKlant] = useState(record.klant)
  const [soort, setSoort] = useState(record.soort)
  const [periodeVan, setPeriodeVan] = useState(record.periodeVan)
  const [periodeTotEnMet, setPeriodeTotEnMet] = useState(record.periodeTotEnMet)
  const [tekst, setTekst] = useState(record.tekst)
  const [verstuurdOp, setVerstuurdOp] = useState(record.verstuurdOp)
  const [openKlant, setOpenKlant] = useState<string | null>(null)
  const readsKlanten = isAuthorized(
    defineVisibility(klantenReadQuery.permissions),
    { user: useCurrentUser() },
  )
  const {
    pending,
    setPending,
    errors,
    commit: commitField,
    indicator,
  } = useFieldSaves<Patch>((patch) => onSaved(record.id, patch))
  /** Every control locks for a visitor who may not edit: `can.edit` sets it. */
  const locked = !canEdit
  const [confirming, setConfirming] = useState(false)

  async function commitTitle(next: string) {
    const ok = await commitField(
      'title',
      saved.title,
      next,
      setTitle,
      (latest) => ({ title: latest }),
      (latest) => put({ data: { recordId: record.id, title: latest } }),
      'Titel opslaan is niet gelukt',
    )
    if (ok) setSaved((current) => ({ ...current, title: next }))
  }

  async function commitStatus(incoming: string | null) {
    if (!FIELDS.status || incoming === null) return
    await commitField(
      'status',
      status,
      incoming,
      setStatus,
      (next) => ({ status: next }),
      () => put({ data: { recordId: record.id, status: incoming } }),
      'Status opslaan is niet gelukt',
    )
  }

  async function commitKlant(incoming: { id: string; label: string } | null) {
    await commitField(
      'klant',
      klant,
      incoming,
      setKlant,
      (next) => ({ klant: next }),
      (next) =>
        put({
          data: { recordId: record.id, klant: next === null ? null : next.id },
        }),
      'Klant opslaan is niet gelukt',
    )
  }

  async function commitSoort(incoming: { id: string; label: string } | null) {
    await commitField(
      'soort',
      soort,
      incoming,
      setSoort,
      (next) => ({ soort: next }),
      (next) =>
        put({
          data: { recordId: record.id, soort: next === null ? null : next.id },
        }),
      'Soort opslaan is niet gelukt',
    )
  }

  async function commitPeriodeVan(incoming: string | null) {
    await commitField(
      'periodeVan',
      periodeVan,
      incoming,
      setPeriodeVan,
      (next) => ({ periodeVan: next }),
      (next) => put({ data: { recordId: record.id, periodeVan: next } }),
      'Periode opslaan is niet gelukt',
    )
  }

  async function commitPeriodeTotEnMet(incoming: string | null) {
    await commitField(
      'periodeTotEnMet',
      periodeTotEnMet,
      incoming,
      setPeriodeTotEnMet,
      (next) => ({ periodeTotEnMet: next }),
      (next) => put({ data: { recordId: record.id, periodeTotEnMet: next } }),
      'Periode opslaan is niet gelukt',
    )
  }

  async function commitTekst(incoming: string) {
    const ok = await commitField(
      'tekst',
      saved.tekst,
      incoming,
      setTekst,
      (next) => ({ tekst: next }),
      (next) => put({ data: { recordId: record.id, tekst: next } }),
      'Tekst opslaan is niet gelukt',
    )
    if (ok) setSaved((current) => ({ ...current, tekst: incoming }))
  }

  async function commitVerstuurdOp(incoming: string | null) {
    await commitField(
      'verstuurdOp',
      verstuurdOp,
      incoming,
      setVerstuurdOp,
      (next) => ({ verstuurdOp: next }),
      (next) => put({ data: { recordId: record.id, verstuurdOp: next } }),
      'Verstuurd op opslaan is niet gelukt',
    )
  }

  /** The drawer is in the address, so the page's link is this record's. */
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast('Link gekopieerd')
    } catch {
      toast.error('Link kopiëren is niet gelukt')
    }
  }

  /** Copies the update's text for WhatsApp, in the browser. Nothing is sent from here. */
  async function copyForWhatsapp() {
    if (tekst.trim() === '') {
      toast.error('Er is nog geen tekst om te kopiëren')
      return
    }
    try {
      await navigator.clipboard.writeText(tekst)
      toast('Tekst gekopieerd. Plak hem in WhatsApp.')
    } catch {
      toast.error('Tekst kopiëren is niet gelukt')
    }
  }

  /** Records that the update was sent by hand: Status Verstuurd, Verstuurd op today. */
  async function markSent() {
    setPending('markSent')
    try {
      const done = await sendMark({ data: { recordId: record.id } })
      setStatus(STATUS_VERSTUURD)
      setVerstuurdOp(done.verstuurdOp)
      onSaved(record.id, {
        status: STATUS_VERSTUURD,
        verstuurdOp: done.verstuurdOp,
      })
      toast('Update gemarkeerd als verstuurd')
    } catch {
      toast.error('Markeren als verstuurd is niet gelukt')
    } finally {
      setPending(null)
    }
  }

  async function confirmDelete() {
    setPending('delete')
    // Leave first — a refresh on a deleted record lands on not-found.
    onOpenChange(false)
    try {
      await remove({ data: { recordId: record.id } })
      toast('Update verwijderd')
      await onDeleted(record.id)
    } catch {
      toast.error('Update verwijderen is niet gelukt')
    } finally {
      setPending(null)
    }
  }

  return (
    <>
      <SheetHeader className="pr-14">
        {/* The header sits one step higher than its padding, so its buttons line up with the sheet's close button. */}
        <div className="-mt-1 flex min-h-7 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {record.recordKey ? (
              <Button
                variant="ghost"
                size="xs"
                className="-ml-2 font-mono text-muted-foreground"
                title="Link kopiëren"
                onClick={() => void copyLink()}
              >
                {record.recordKey}
              </Button>
            ) : null}
            {FIELDS.status && (
              <PillSelect
                label="Status"
                value={status}
                choices={options.status ?? []}
                size="xs"
                disabled={locked || pending === 'status'}
                onChange={(next) => void commitStatus(next?.id ?? null)}
              />
            )}
            <PillSelect
              label={'Soort'}
              value={soort?.id ?? null}
              choices={options.soort ?? []}
              noneLabel={'Geen soort'}
              size="xs"
              disabled={locked || pending === 'soort'}
              onChange={(next) => void commitSoort(next)}
            />
            {/* After the pills, its words take the free space, so no button moves and none gets a gap beside it. */}
            <SaveIndicator state={indicator} className="min-w-0" />
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Meer acties"
                  />
                }
              >
                <MoreHorizontal />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => void copyLink()}>
                  <Link2 />
                  Link kopiëren
                </DropdownMenuItem>
                {canDelete && <DropdownMenuSeparator />}
                {canDelete && (
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={pending === 'delete'}
                    onClick={() => setConfirming(true)}
                  >
                    {pending === 'delete' ? 'Verwijderen…' : 'Verwijderen'}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="-mx-2 min-w-0">
          <SheetTitle className="sr-only">
            {title === '' ? 'Zonder titel' : title}
          </SheetTitle>
          <InlineText
            aria-label={FIELDS.title.name}
            value={title}
            required
            placeholder="Zonder titel"
            disabled={locked || pending === 'title'}
            variant="heading"
            onCommit={(next) => void commitTitle(next)}
          />
          {errors.title ? (
            <div className="px-2 pt-1">
              <FieldError>{errors.title}</FieldError>
            </div>
          ) : null}
        </div>
        <SheetDescription className="text-xs">
          <LocaleText>
            {[
              klant?.label,
              periodeVan === null
                ? record.recordCreated
                  ? formatDate(record.recordCreated, formatting, {
                      dateStyle: 'medium',
                    })
                  : undefined
                : formatDateTime(periodeVan, formatting, {
                    dateStyle: 'medium',
                  }),
            ]
              .filter((part) => part !== undefined)
              .join(' · ') || 'Wijzigingen worden direct opgeslagen.'}
          </LocaleText>
        </SheetDescription>
        <FieldError>{errors.status}</FieldError>
        <FieldError>{errors.soort}</FieldError>
      </SheetHeader>
      <div className="-mt-1 min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-1 pb-4">
        <div className="-mx-2 space-y-6">
          {children}
          <section className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 px-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void copyForWhatsapp()}
              >
                <Copy />
                Kopieer voor WhatsApp
              </Button>
              {canEdit && status !== STATUS_VERSTUURD && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending === 'markSent'}
                  onClick={() => void markSent()}
                >
                  <CheckCheck />
                  Markeer als verstuurd
                </Button>
              )}
            </div>
            <p className="px-2 text-xs text-muted-foreground">
              Er wordt niets automatisch verstuurd. Kopieer de tekst, plak hem
              zelf in WhatsApp en markeer de update daarna als verstuurd.
            </p>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Klant
            </p>
            <div className="space-y-0.5">
              <PropertyRow
                label={'Klant'}
                icon={<Link2 />}
                error={errors.klant}
              >
                <div className="flex items-center gap-1">
                  <div className="min-w-0 flex-1">
                    <InlineLink
                      aria-label={'Klant'}
                      value={klant}
                      options={options.klant ?? []}
                      placeholder={'Klant kiezen'}
                      noneLabel="Geen"
                      searchPlaceholder="Zoeken…"
                      disabled={locked || pending === 'klant'}
                      onChange={(next) => void commitKlant(next)}
                    />
                  </div>
                  {klant !== null && readsKlanten ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Klant openen"
                      onClick={() => setOpenKlant(klant.id)}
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
            </div>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Periode en verzending
            </p>
            <div className="space-y-0.5">
              <PropertyRow
                label={'Periode van'}
                icon={<Calendar />}
                error={errors.periodeVan}
              >
                <InlineDate
                  aria-label={'Periode van'}
                  value={periodeVan}
                  placeholder={'Datum kiezen'}
                  disabled={locked || pending === 'periodeVan'}
                  onChange={(next) => void commitPeriodeVan(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Periode tot en met'}
                icon={<Calendar />}
                error={errors.periodeTotEnMet}
              >
                <InlineDate
                  aria-label={'Periode tot en met'}
                  value={periodeTotEnMet}
                  placeholder={'Datum kiezen'}
                  disabled={locked || pending === 'periodeTotEnMet'}
                  onChange={(next) => void commitPeriodeTotEnMet(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Verstuurd op'}
                icon={<Calendar />}
                error={errors.verstuurdOp}
              >
                <InlineDate
                  aria-label={'Verstuurd op'}
                  value={verstuurdOp}
                  placeholder={'Nog niet verstuurd'}
                  disabled={locked || pending === 'verstuurdOp'}
                  onChange={(next) => void commitVerstuurdOp(next)}
                />
              </PropertyRow>
              {'lastModified' in record && (
                <PropertyRow label={'Laatst gewijzigd'} icon={<Calendar />}>
                  <div className="px-2">
                    <ReadOnlyValue
                      value={record.lastModified}
                      format="dateTime"
                    />
                  </div>
                </PropertyRow>
              )}
            </div>
          </section>
          <section className="space-y-1 border-t pt-5">
            <p className="px-2 text-xs text-muted-foreground">Tekst</p>
            <InlineText
              aria-label={'Tekst'}
              value={tekst}
              placeholder={'Schrijf hier de update voor de klant'}
              multiline
              disabled={locked || pending === 'tekst'}
              onCommit={(incoming) => void commitTekst(incoming)}
            />
            {errors.tekst ? (
              <div className="px-2 pt-1">
                <FieldError>{errors.tekst}</FieldError>
              </div>
            ) : null}
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Deze update verwijderen?"
        description={`“${title === '' ? 'Zonder titel' : title}” wordt verwijderd. Dit kan niet ongedaan worden gemaakt.`}
        pending={pending === 'delete'}
        onConfirm={() => void confirmDelete()}
      />
    </>
  )
}
