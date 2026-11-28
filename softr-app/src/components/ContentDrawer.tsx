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
  loadOptions,
  loadRecord,
  removeItem,
  toRow,
  updateItem,
} from '#/server/content.ts'
import type { Options, Patch, Row } from '#/server/content.ts'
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
  ExternalLink,
  Link,
  Link2,
  MoreHorizontal,
  Type,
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
import { itemsQuery as creativesReadQuery } from '#/server/creatives.ts'
import { CreativesRecordDrawer } from '#/components/CreativesDrawer.tsx'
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

export function ContentDrawer({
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
      noun="script"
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
export function ContentRecordDrawer({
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
  return <ContentDrawer {...drawer} canEdit={canEdit} canDelete={canDelete} />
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
  const remove = useServerFn(removeItem)
  const formatting = useFormatting()
  // The last value each field saved, held here rather than read off `record`: the page's rows only move
  // once it merges the `onSaved` patch, and a control that read the loader's value would snap back the
  // moment its own save landed.
  const [saved, setSaved] = useState({
    title: record.title,
    hook: record.hook,
    angle: record.angle,
    script: record.script,
    driveLink: record.driveLink,
  })
  const [status, setStatus] = useState(record.status)
  const [title, setTitle] = useState(record.title)
  const [klant, setKlant] = useState(record.klant)
  const [hook, setHook] = useState(record.hook)
  const [angle, setAngle] = useState(record.angle)
  const [script, setScript] = useState(record.script)
  const [filmdatum, setFilmdatum] = useState(record.filmdatum)
  const [advertentie, setAdvertentie] = useState(record.advertentie)
  const [driveLink, setDriveLink] = useState(record.driveLink)
  const [openKlant, setOpenKlant] = useState<string | null>(null)
  const [openAdvertentie, setOpenAdvertentie] = useState<string | null>(null)
  const readsCreatives = isAuthorized(
    defineVisibility(creativesReadQuery.permissions),
    { user: useCurrentUser() },
  )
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

  async function commitHook(incoming: string) {
    const ok = await commitField(
      'hook',
      saved.hook,
      incoming,
      setHook,
      (next) => ({ hook: next }),
      (next) => put({ data: { recordId: record.id, hook: next } }),
      'Hook opslaan is niet gelukt',
    )
    if (ok) setSaved((current) => ({ ...current, hook: incoming }))
  }

  async function commitAngle(incoming: string) {
    const ok = await commitField(
      'angle',
      saved.angle,
      incoming,
      setAngle,
      (next) => ({ angle: next }),
      (next) => put({ data: { recordId: record.id, angle: next } }),
      'Angle opslaan is niet gelukt',
    )
    if (ok) setSaved((current) => ({ ...current, angle: incoming }))
  }

  async function commitScript(incoming: string) {
    const ok = await commitField(
      'script',
      saved.script,
      incoming,
      setScript,
      (next) => ({ script: next }),
      (next) => put({ data: { recordId: record.id, script: next } }),
      'Script opslaan is niet gelukt',
    )
    if (ok) setSaved((current) => ({ ...current, script: incoming }))
  }

  async function commitFilmdatum(incoming: string | null) {
    await commitField(
      'filmdatum',
      filmdatum,
      incoming,
      setFilmdatum,
      (next) => ({ filmdatum: next }),
      (next) => put({ data: { recordId: record.id, filmdatum: next } }),
      'Filmdatum opslaan is niet gelukt',
    )
  }

  async function commitAdvertentie(
    incoming: { id: string; label: string } | null,
  ) {
    await commitField(
      'advertentie',
      advertentie,
      incoming,
      setAdvertentie,
      (next) => ({ advertentie: next }),
      (next) =>
        put({
          data: {
            recordId: record.id,
            advertentie: next === null ? null : next.id,
          },
        }),
      'Advertentie opslaan is niet gelukt',
    )
  }

  async function commitDriveLink(incoming: string) {
    const ok = await commitField(
      'driveLink',
      saved.driveLink,
      incoming,
      setDriveLink,
      (next) => ({ driveLink: next }),
      (next) => put({ data: { recordId: record.id, driveLink: next } }),
      'Drive-link opslaan is niet gelukt',
      (next) =>
        next === '' ||
        /^(https?:\/\/)?([^\s./?#@:]+\.)+[^\s./?#@:\d]{2,}(:\d{1,5})?([/?#]\S*)?$/.test(
          next,
        )
          ? undefined
          : 'Voer een geldig webadres in',
    )
    if (ok) setSaved((current) => ({ ...current, driveLink: incoming }))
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

  async function confirmDelete() {
    setPending('delete')
    // Leave first — a refresh on a deleted record lands on not-found.
    onOpenChange(false)
    try {
      await remove({ data: { recordId: record.id } })
      toast('Script verwijderd')
      await onDeleted(record.id)
    } catch {
      toast.error('Script verwijderen is niet gelukt')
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
              filmdatum === null
                ? record.recordCreated
                  ? formatDate(record.recordCreated, formatting, {
                      dateStyle: 'medium',
                    })
                  : undefined
                : formatDateTime(filmdatum, formatting, {
                    dateStyle: 'medium',
                  }),
            ]
              .filter((part) => part !== undefined)
              .join(' · ') || 'Wijzigingen worden direct opgeslagen.'}
          </LocaleText>
        </SheetDescription>
        <FieldError>{errors.status}</FieldError>
      </SheetHeader>
      <div className="-mt-1 min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pt-1 pb-4">
        <div className="-mx-2 space-y-6">
          {children}
          <section className="space-y-2">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Details
            </p>
            <div className="space-y-0.5">
              <PropertyRow label={'Angle'} icon={<Type />} error={errors.angle}>
                <InlineText
                  aria-label={'Angle'}
                  value={angle}
                  placeholder={'Angle toevoegen'}
                  disabled={locked || pending === 'angle'}
                  onCommit={(next) => void commitAngle(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Drive-link'}
                icon={<Link />}
                error={errors.driveLink}
              >
                <div className="flex items-center gap-1">
                  <div className="min-w-0 flex-1">
                    <InlineText
                      aria-label={'Drive-link'}
                      value={driveLink}
                      placeholder={'Drive-link toevoegen'}
                      disabled={locked || pending === 'driveLink'}
                      onCommit={(next) => void commitDriveLink(next)}
                    />
                  </div>
                  {driveLink !== '' ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Drive-link openen"
                      nativeButton={false}
                      render={
                        <a href={driveLink} target="_blank" rel="noreferrer" />
                      }
                    >
                      <ExternalLink />
                    </Button>
                  ) : null}
                </div>
              </PropertyRow>
            </div>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Gekoppeld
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
              <PropertyRow
                label={'Advertentie'}
                icon={<Link2 />}
                error={errors.advertentie}
              >
                <div className="flex items-center gap-1">
                  <div className="min-w-0 flex-1">
                    <InlineLink
                      aria-label={'Advertentie'}
                      value={advertentie}
                      options={options.advertentie ?? []}
                      placeholder={'Advertentie kiezen'}
                      noneLabel="Geen"
                      searchPlaceholder="Zoeken…"
                      disabled={locked || pending === 'advertentie'}
                      onChange={(next) => void commitAdvertentie(next)}
                    />
                  </div>
                  {advertentie !== null && readsCreatives ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Advertentie openen"
                      onClick={() => setOpenAdvertentie(advertentie.id)}
                    >
                      <ArrowUpRight />
                    </Button>
                  ) : null}
                </div>
                <CreativesRecordDrawer
                  recordId={openAdvertentie}
                  onClose={() => setOpenAdvertentie(null)}
                />
              </PropertyRow>
            </div>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Planning
            </p>
            <div className="space-y-0.5">
              <PropertyRow
                label={'Filmdatum'}
                icon={<Calendar />}
                error={errors.filmdatum}
              >
                <InlineDate
                  aria-label={'Filmdatum'}
                  value={filmdatum}
                  placeholder={'Filmdatum kiezen'}
                  disabled={locked || pending === 'filmdatum'}
                  onChange={(next) => void commitFilmdatum(next)}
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
            <p className="px-2 text-xs text-muted-foreground">Hook</p>
            <InlineText
              aria-label={'Hook'}
              value={hook}
              placeholder={'Voeg een hook toe'}
              multiline
              disabled={locked || pending === 'hook'}
              onCommit={(incoming) => void commitHook(incoming)}
            />
            {errors.hook ? (
              <div className="px-2 pt-1">
                <FieldError>{errors.hook}</FieldError>
              </div>
            ) : null}
          </section>
          <section className="space-y-1">
            <p className="px-2 text-xs text-muted-foreground">Script</p>
            <InlineText
              aria-label={'Script'}
              value={script}
              placeholder={'Schrijf het script'}
              multiline
              disabled={locked || pending === 'script'}
              onCommit={(incoming) => void commitScript(incoming)}
            />
            {errors.script ? (
              <div className="px-2 pt-1">
                <FieldError>{errors.script}</FieldError>
              </div>
            ) : null}
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Dit script verwijderen?"
        description={`“${title === '' ? 'Zonder titel' : title}” wordt verwijderd. Dit kan niet ongedaan worden gemaakt.`}
        pending={pending === 'delete'}
        onConfirm={() => void confirmDelete()}
      />
    </>
  )
}
