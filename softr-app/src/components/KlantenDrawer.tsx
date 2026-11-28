import { useState } from 'react'
import type { ReactNode } from 'react'
import { useServerFn } from '@tanstack/react-start'
import {
  defineVisibility,
  formatDate,
  isAuthorized,
  useCurrentUser,
  useFormatting,
} from '@softr/sdk'
import { toast } from 'sonner'
import { ConfirmDialog } from '#/components/kit/confirm-dialog.tsx'
import { linkLoader } from '#/lib/field-values.ts'
import { LocaleText } from '#/components/kit/locale-text.tsx'
import {
  FIELDS,
  deleteMutation,
  loadOptions,
  loadRecord,
  removeItem,
  toRow,
  updateItem,
  updateMutation,
} from '#/server/klanten.ts'
import type { Options, Patch, Row } from '#/server/klanten.ts'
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
import { LinkedRecordPicker } from '#/components/fields/LinkedRecordPicker.tsx'
import { NumberInput } from '#/components/fields/NumberInput.tsx'
import {
  Calendar,
  CircleDashed,
  ExternalLink,
  Hash,
  Link,
  Link2,
  MoreHorizontal,
  Type,
  User,
} from 'lucide-react'
import {
  InlineDate,
  InlineLink,
  InlineSelect,
  InlineText,
  PropertyRow,
  SaveIndicator,
  useFieldSaves,
} from '#/components/kit/inline-edit.tsx'
import { ReadOnlyValue } from '#/components/fields/ReadOnlyValue.tsx'
import { itemsQuery as contentReadQuery } from '#/server/content.ts'
import { ContentRecordDrawer } from '#/components/ContentDrawer.tsx'
import { itemsQuery as creativesReadQuery } from '#/server/creatives.ts'
import { CreativesRecordDrawer } from '#/components/CreativesDrawer.tsx'
import { itemsQuery as klantupdatesReadQuery } from '#/server/klantupdates.ts'
import { KlantupdatesRecordDrawer } from '#/components/KlantupdatesDrawer.tsx'
import { itemsQuery as leadmaandenReadQuery } from '#/server/leadmaanden.ts'
import { LeadmaandenRecordDrawer } from '#/components/LeadmaandenDrawer.tsx'
import { itemsQuery as learningsReadQuery } from '#/server/learnings.ts'
import { LearningsRecordDrawer } from '#/components/LearningsDrawer.tsx'
import { itemsQuery as logboekReadQuery } from '#/server/logboek.ts'
import { LogboekRecordDrawer } from '#/components/LogboekDrawer.tsx'
import { itemsQuery as resultatenReadQuery } from '#/server/resultaten.ts'
import { ResultatenRecordDrawer } from '#/components/ResultatenDrawer.tsx'
import { itemsQuery as takenReadQuery } from '#/server/taken.ts'
import { TakenRecordDrawer } from '#/components/TakenDrawer.tsx'
import { ContentRecords } from '#/components/ContentRecords.tsx'
import { CreativesRecords } from '#/components/CreativesRecords.tsx'
import { KlantupdatesRecords } from '#/components/KlantupdatesRecords.tsx'
import { LeadmaandenRecords } from '#/components/LeadmaandenRecords.tsx'
import { LearningsRecords } from '#/components/LearningsRecords.tsx'
import { LogboekRecords } from '#/components/LogboekRecords.tsx'
import { ResultatenRecords } from '#/components/ResultatenRecords.tsx'
import { TakenRecords } from '#/components/TakenRecords.tsx'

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

export function KlantenDrawer({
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
      noun="klanten"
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
export function KlantenRecordDrawer({
  recordId,
  onClose,
  canEdit,
  canDelete,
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
  // Opened from another entity's page, it follows the groups the writes are declared for.
  const user = useCurrentUser()
  const mayEdit =
    canEdit ??
    isAuthorized(defineVisibility(updateMutation.permissions), { user })
  const mayDelete =
    canDelete ??
    isAuthorized(defineVisibility(deleteMutation.permissions), { user })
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
  return <KlantenDrawer {...drawer} canEdit={mayEdit} canDelete={mayDelete} />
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
    plaats: record.plaats,
    contractwaarde: record.contractwaarde,
    adbudget: record.adbudget,
    standaardDealwaarde: record.standaardDealwaarde,
    garantie: record.garantie,
    aanbod: record.aanbod,
    risicoscore: record.risicoscore,
    risicoRedenen: record.risicoRedenen,
    signalen: record.signalen,
    datagaten: record.datagaten,
    notities: record.notities,
    driveMap: record.driveMap,
    fITLYOSID: record.fITLYOSID,
  })
  const [status, setStatus] = useState(record.status)
  const [title, setTitle] = useState(record.title)
  const [type, setType] = useState(record.type)
  const [plaats, setPlaats] = useState(record.plaats)
  const [mediaBuyer, setMediaBuyer] = useState(record.mediaBuyer)
  const [contractStart, setContractStart] = useState(record.contractStart)
  const [contractEind, setContractEind] = useState(record.contractEind)
  const [contractwaarde, setContractwaarde] = useState(record.contractwaarde)
  const [adbudget, setAdbudget] = useState(record.adbudget)
  const [standaardDealwaarde, setStandaardDealwaarde] = useState(
    record.standaardDealwaarde,
  )
  const [garantie, setGarantie] = useState(record.garantie)
  const [aanbod, setAanbod] = useState(record.aanbod)
  const [verlenging, setVerlenging] = useState(record.verlenging)
  const [risico, setRisico] = useState(record.risico)
  const [risicoscore, setRisicoscore] = useState(record.risicoscore)
  const [risicoRedenen, setRisicoRedenen] = useState(record.risicoRedenen)
  const [signalen, setSignalen] = useState(record.signalen)
  const [datagaten, setDatagaten] = useState(record.datagaten)
  const [metaDataTM, setMetaDataTM] = useState(record.metaDataTM)
  const [gHLDataTM, setGHLDataTM] = useState(record.gHLDataTM)
  const [notities, setNotities] = useState(record.notities)
  const [driveMap, setDriveMap] = useState(record.driveMap)
  const [resultaten, setResultaten] = useState(record.resultaten)
  const [creatives, setCreatives] = useState(record.creatives)
  const [leadmaanden, setLeadmaanden] = useState(record.leadmaanden)
  const [taken, setTaken] = useState(record.taken)
  const [logboek, setLogboek] = useState(record.logboek)
  const [klantupdates, setKlantupdates] = useState(record.klantupdates)
  const [content, setContent] = useState(record.content)
  const [learnings, setLearnings] = useState(record.learnings)
  const [openResultaten, setOpenResultaten] = useState<string | null>(null)
  const [openCreatives, setOpenCreatives] = useState<string | null>(null)
  const [openLeadmaanden, setOpenLeadmaanden] = useState<string | null>(null)
  const [openTaken, setOpenTaken] = useState<string | null>(null)
  const [openLogboek, setOpenLogboek] = useState<string | null>(null)
  const [openKlantupdates, setOpenKlantupdates] = useState<string | null>(null)
  const [openContent, setOpenContent] = useState<string | null>(null)
  const [openLearnings, setOpenLearnings] = useState<string | null>(null)
  const readsContent = isAuthorized(
    defineVisibility(contentReadQuery.permissions),
    { user: useCurrentUser() },
  )
  const readsCreatives = isAuthorized(
    defineVisibility(creativesReadQuery.permissions),
    { user: useCurrentUser() },
  )
  const readsKlantupdates = isAuthorized(
    defineVisibility(klantupdatesReadQuery.permissions),
    { user: useCurrentUser() },
  )
  const readsLeadmaanden = isAuthorized(
    defineVisibility(leadmaandenReadQuery.permissions),
    { user: useCurrentUser() },
  )
  const readsLearnings = isAuthorized(
    defineVisibility(learningsReadQuery.permissions),
    { user: useCurrentUser() },
  )
  const readsLogboek = isAuthorized(
    defineVisibility(logboekReadQuery.permissions),
    { user: useCurrentUser() },
  )
  const readsResultaten = isAuthorized(
    defineVisibility(resultatenReadQuery.permissions),
    { user: useCurrentUser() },
  )
  const readsTaken = isAuthorized(
    defineVisibility(takenReadQuery.permissions),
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
      'Could not save the name',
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
      'Could not save the status',
    )
  }

  async function commitType(incoming: { id: string; label: string } | null) {
    await commitField(
      'type',
      type,
      incoming,
      setType,
      (next) => ({ type: next }),
      (next) =>
        put({
          data: { recordId: record.id, type: next === null ? null : next.id },
        }),
      'Could not save the type',
    )
  }

  async function commitPlaats(incoming: string) {
    const ok = await commitField(
      'plaats',
      saved.plaats,
      incoming,
      setPlaats,
      (next) => ({ plaats: next }),
      (next) => put({ data: { recordId: record.id, plaats: next } }),
      'Could not save the plaats',
    )
    if (ok) setSaved((current) => ({ ...current, plaats: incoming }))
  }

  async function commitMediaBuyer(
    incoming: { id: string; label: string } | null,
  ) {
    await commitField(
      'mediaBuyer',
      mediaBuyer,
      incoming,
      setMediaBuyer,
      (next) => ({ mediaBuyer: next }),
      (next) =>
        put({
          data: {
            recordId: record.id,
            mediaBuyer: next === null ? null : next.id,
          },
        }),
      'Could not save the media buyer',
    )
  }

  async function commitContractStart(incoming: string | null) {
    await commitField(
      'contractStart',
      contractStart,
      incoming,
      setContractStart,
      (next) => ({ contractStart: next }),
      (next) => put({ data: { recordId: record.id, contractStart: next } }),
      'Could not save the contract start',
    )
  }

  async function commitContractEind(incoming: string | null) {
    await commitField(
      'contractEind',
      contractEind,
      incoming,
      setContractEind,
      (next) => ({ contractEind: next }),
      (next) => put({ data: { recordId: record.id, contractEind: next } }),
      'Could not save the contract eind',
    )
  }

  async function commitContractwaarde() {
    const ok = await commitField(
      'contractwaarde',
      saved.contractwaarde,
      contractwaarde,
      setContractwaarde,
      (next) => ({ contractwaarde: next }),
      (next) => put({ data: { recordId: record.id, contractwaarde: next } }),
      'Could not save the contractwaarde',
    )
    if (ok)
      setSaved((current) => ({ ...current, contractwaarde: contractwaarde }))
  }

  async function commitAdbudget() {
    const ok = await commitField(
      'adbudget',
      saved.adbudget,
      adbudget,
      setAdbudget,
      (next) => ({ adbudget: next }),
      (next) => put({ data: { recordId: record.id, adbudget: next } }),
      'Could not save the adbudget',
    )
    if (ok) setSaved((current) => ({ ...current, adbudget: adbudget }))
  }

  async function commitStandaardDealwaarde() {
    const ok = await commitField(
      'standaardDealwaarde',
      saved.standaardDealwaarde,
      standaardDealwaarde,
      setStandaardDealwaarde,
      (next) => ({ standaardDealwaarde: next }),
      (next) =>
        put({ data: { recordId: record.id, standaardDealwaarde: next } }),
      'Could not save the standaard dealwaarde',
    )
    if (ok)
      setSaved((current) => ({
        ...current,
        standaardDealwaarde: standaardDealwaarde,
      }))
  }

  async function commitGarantie(incoming: string) {
    const ok = await commitField(
      'garantie',
      saved.garantie,
      incoming,
      setGarantie,
      (next) => ({ garantie: next }),
      (next) => put({ data: { recordId: record.id, garantie: next } }),
      'Could not save the garantie',
    )
    if (ok) setSaved((current) => ({ ...current, garantie: incoming }))
  }

  async function commitAanbod(incoming: string) {
    const ok = await commitField(
      'aanbod',
      saved.aanbod,
      incoming,
      setAanbod,
      (next) => ({ aanbod: next }),
      (next) => put({ data: { recordId: record.id, aanbod: next } }),
      'Could not save the aanbod',
    )
    if (ok) setSaved((current) => ({ ...current, aanbod: incoming }))
  }

  async function commitVerlenging(
    incoming: { id: string; label: string } | null,
  ) {
    await commitField(
      'verlenging',
      verlenging,
      incoming,
      setVerlenging,
      (next) => ({ verlenging: next }),
      (next) =>
        put({
          data: {
            recordId: record.id,
            verlenging: next === null ? null : next.id,
          },
        }),
      'Could not save the verlenging',
    )
  }

  async function commitRisico(incoming: { id: string; label: string } | null) {
    await commitField(
      'risico',
      risico,
      incoming,
      setRisico,
      (next) => ({ risico: next }),
      (next) =>
        put({
          data: { recordId: record.id, risico: next === null ? null : next.id },
        }),
      'Could not save the risico',
    )
  }

  async function commitRisicoscore() {
    const ok = await commitField(
      'risicoscore',
      saved.risicoscore,
      risicoscore,
      setRisicoscore,
      (next) => ({ risicoscore: next }),
      (next) => put({ data: { recordId: record.id, risicoscore: next } }),
      'Could not save the risicoscore',
    )
    if (ok) setSaved((current) => ({ ...current, risicoscore: risicoscore }))
  }

  async function commitRisicoRedenen(incoming: string) {
    const ok = await commitField(
      'risicoRedenen',
      saved.risicoRedenen,
      incoming,
      setRisicoRedenen,
      (next) => ({ risicoRedenen: next }),
      (next) => put({ data: { recordId: record.id, risicoRedenen: next } }),
      'Could not save the risico-redenen',
    )
    if (ok) setSaved((current) => ({ ...current, risicoRedenen: incoming }))
  }

  async function commitSignalen(incoming: string) {
    const ok = await commitField(
      'signalen',
      saved.signalen,
      incoming,
      setSignalen,
      (next) => ({ signalen: next }),
      (next) => put({ data: { recordId: record.id, signalen: next } }),
      'Could not save the signalen',
    )
    if (ok) setSaved((current) => ({ ...current, signalen: incoming }))
  }

  async function commitDatagaten(incoming: string) {
    const ok = await commitField(
      'datagaten',
      saved.datagaten,
      incoming,
      setDatagaten,
      (next) => ({ datagaten: next }),
      (next) => put({ data: { recordId: record.id, datagaten: next } }),
      'Could not save the datagaten',
    )
    if (ok) setSaved((current) => ({ ...current, datagaten: incoming }))
  }

  async function commitMetaDataTM(incoming: string | null) {
    await commitField(
      'metaDataTM',
      metaDataTM,
      incoming,
      setMetaDataTM,
      (next) => ({ metaDataTM: next }),
      (next) => put({ data: { recordId: record.id, metaDataTM: next } }),
      'Could not save the meta data t/m',
    )
  }

  async function commitGHLDataTM(incoming: string | null) {
    await commitField(
      'gHLDataTM',
      gHLDataTM,
      incoming,
      setGHLDataTM,
      (next) => ({ gHLDataTM: next }),
      (next) => put({ data: { recordId: record.id, gHLDataTM: next } }),
      'Could not save the ghl data t/m',
    )
  }

  async function commitNotities(incoming: string) {
    const ok = await commitField(
      'notities',
      saved.notities,
      incoming,
      setNotities,
      (next) => ({ notities: next }),
      (next) => put({ data: { recordId: record.id, notities: next } }),
      'Could not save the notities',
    )
    if (ok) setSaved((current) => ({ ...current, notities: incoming }))
  }

  async function commitDriveMap(incoming: string) {
    const ok = await commitField(
      'driveMap',
      saved.driveMap,
      incoming,
      setDriveMap,
      (next) => ({ driveMap: next }),
      (next) => put({ data: { recordId: record.id, driveMap: next } }),
      'Could not save the drive-map',
      (next) =>
        next === '' ||
        /^(https?:\/\/)?([^\s./?#@:]+\.)+[^\s./?#@:\d]{2,}(:\d{1,5})?([/?#]\S*)?$/.test(
          next,
        )
          ? undefined
          : 'Enter a valid web address',
    )
    if (ok) setSaved((current) => ({ ...current, driveMap: incoming }))
  }

  async function commitResultaten(
    incoming: Array<{ id: string; label: string }>,
  ) {
    await commitField(
      'resultaten',
      resultaten,
      incoming,
      setResultaten,
      (next) => ({ resultaten: next }),
      (next) =>
        put({
          data: {
            recordId: record.id,
            resultaten: next.map((link) => link.id),
          },
        }),
      'Could not save the resultaten',
    )
  }

  async function commitCreatives(
    incoming: Array<{ id: string; label: string }>,
  ) {
    await commitField(
      'creatives',
      creatives,
      incoming,
      setCreatives,
      (next) => ({ creatives: next }),
      (next) =>
        put({
          data: { recordId: record.id, creatives: next.map((link) => link.id) },
        }),
      'Could not save the creatives',
    )
  }

  async function commitLeadmaanden(
    incoming: Array<{ id: string; label: string }>,
  ) {
    await commitField(
      'leadmaanden',
      leadmaanden,
      incoming,
      setLeadmaanden,
      (next) => ({ leadmaanden: next }),
      (next) =>
        put({
          data: {
            recordId: record.id,
            leadmaanden: next.map((link) => link.id),
          },
        }),
      'Could not save the leadmaanden',
    )
  }

  async function commitTaken(incoming: Array<{ id: string; label: string }>) {
    await commitField(
      'taken',
      taken,
      incoming,
      setTaken,
      (next) => ({ taken: next }),
      (next) =>
        put({
          data: { recordId: record.id, taken: next.map((link) => link.id) },
        }),
      'Could not save the taken',
    )
  }

  async function commitLogboek(incoming: Array<{ id: string; label: string }>) {
    await commitField(
      'logboek',
      logboek,
      incoming,
      setLogboek,
      (next) => ({ logboek: next }),
      (next) =>
        put({
          data: { recordId: record.id, logboek: next.map((link) => link.id) },
        }),
      'Could not save the logboek',
    )
  }

  async function commitKlantupdates(
    incoming: Array<{ id: string; label: string }>,
  ) {
    await commitField(
      'klantupdates',
      klantupdates,
      incoming,
      setKlantupdates,
      (next) => ({ klantupdates: next }),
      (next) =>
        put({
          data: {
            recordId: record.id,
            klantupdates: next.map((link) => link.id),
          },
        }),
      'Could not save the klantupdates',
    )
  }

  async function commitContent(incoming: Array<{ id: string; label: string }>) {
    await commitField(
      'content',
      content,
      incoming,
      setContent,
      (next) => ({ content: next }),
      (next) =>
        put({
          data: { recordId: record.id, content: next.map((link) => link.id) },
        }),
      'Could not save the content',
    )
  }

  async function commitLearnings(
    incoming: Array<{ id: string; label: string }>,
  ) {
    await commitField(
      'learnings',
      learnings,
      incoming,
      setLearnings,
      (next) => ({ learnings: next }),
      (next) =>
        put({
          data: { recordId: record.id, learnings: next.map((link) => link.id) },
        }),
      'Could not save the learnings',
    )
  }

  /** The drawer is in the address, so the page's link is this record's. */
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast('Link copied')
    } catch {
      toast.error('Could not copy the link')
    }
  }

  async function confirmDelete() {
    setPending('delete')
    // Leave first — a refresh on a deleted record lands on not-found.
    onOpenChange(false)
    try {
      await remove({ data: { recordId: record.id } })
      toast('Deleted')
      await onDeleted(record.id)
    } catch {
      toast.error('Could not delete this klanten')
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
                title="Copy link"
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
                    aria-label="More actions"
                  />
                }
              >
                <MoreHorizontal />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => void copyLink()}>
                  <Link2 />
                  Copy link
                </DropdownMenuItem>
                {canDelete && <DropdownMenuSeparator />}
                {canDelete && (
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={pending === 'delete'}
                    onClick={() => setConfirming(true)}
                  >
                    {pending === 'delete' ? 'Deleting…' : 'Delete'}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="-mx-2 min-w-0">
          <SheetTitle className="sr-only">
            {title === '' ? 'Untitled' : title}
          </SheetTitle>
          <InlineText
            aria-label={FIELDS.title.name}
            value={title}
            required
            placeholder="Untitled"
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
              mediaBuyer?.label,
              record.recordCreated
                ? formatDate(record.recordCreated, formatting, {
                    dateStyle: 'medium',
                  })
                : undefined,
            ]
              .filter((part) => part !== undefined)
              .join(' · ') || 'Changes save as you make them.'}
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
              <PropertyRow
                label={'Type'}
                icon={<CircleDashed />}
                error={errors.type}
              >
                <InlineSelect
                  aria-label={'Type'}
                  value={type?.id ?? null}
                  choices={options.type ?? []}
                  placeholder={'Set type'}
                  noneLabel="None"
                  disabled={locked || pending === 'type'}
                  onChange={(next) => void commitType(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Plaats'}
                icon={<Type />}
                error={errors.plaats}
              >
                <InlineText
                  aria-label={'Plaats'}
                  value={plaats}
                  placeholder={'Set plaats'}
                  disabled={locked || pending === 'plaats'}
                  onCommit={(next) => void commitPlaats(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Garantie'}
                icon={<Type />}
                error={errors.garantie}
              >
                <InlineText
                  aria-label={'Garantie'}
                  value={garantie}
                  placeholder={'Set garantie'}
                  disabled={locked || pending === 'garantie'}
                  onCommit={(next) => void commitGarantie(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Aanbod'}
                icon={<Type />}
                error={errors.aanbod}
              >
                <InlineText
                  aria-label={'Aanbod'}
                  value={aanbod}
                  placeholder={'Set aanbod'}
                  disabled={locked || pending === 'aanbod'}
                  onCommit={(next) => void commitAanbod(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Verlenging'}
                icon={<CircleDashed />}
                error={errors.verlenging}
              >
                <InlineSelect
                  aria-label={'Verlenging'}
                  value={verlenging?.id ?? null}
                  choices={options.verlenging ?? []}
                  placeholder={'Set verlenging'}
                  noneLabel="None"
                  disabled={locked || pending === 'verlenging'}
                  onChange={(next) => void commitVerlenging(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Risico'}
                icon={<CircleDashed />}
                error={errors.risico}
              >
                <InlineSelect
                  aria-label={'Risico'}
                  value={risico?.id ?? null}
                  choices={options.risico ?? []}
                  placeholder={'Set risico'}
                  noneLabel="None"
                  disabled={locked || pending === 'risico'}
                  onChange={(next) => void commitRisico(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Drive-map'}
                icon={<Link />}
                error={errors.driveMap}
              >
                <div className="flex items-center gap-1">
                  <div className="min-w-0 flex-1">
                    <InlineText
                      aria-label={'Drive-map'}
                      value={driveMap}
                      placeholder={'Set drive-map'}
                      disabled={locked || pending === 'driveMap'}
                      onCommit={(next) => void commitDriveMap(next)}
                    />
                  </div>
                  {driveMap !== '' ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Open"
                      nativeButton={false}
                      render={
                        <a href={driveMap} target="_blank" rel="noreferrer" />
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
              Related
            </p>
            <div className="space-y-0.5">
              <PropertyRow
                label={'Media buyer'}
                icon={<User />}
                error={errors.mediaBuyer}
              >
                <InlineLink
                  aria-label={'Media buyer'}
                  value={mediaBuyer}
                  options={options.mediaBuyer ?? []}
                  placeholder={'Set media buyer'}
                  noneLabel="None"
                  searchPlaceholder="Search…"
                  person
                  disabled={locked || pending === 'mediaBuyer'}
                  onChange={(next) => void commitMediaBuyer(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Resultaten'}
                icon={<Link2 />}
                error={errors.resultaten}
              >
                <div className="px-2 py-1">
                  <LinkedRecordPicker
                    id="drawer-resultaten"
                    multiple={true}
                    searchable
                    value={resultaten}
                    load={linkLoader(options.resultaten)}
                    disabled={locked || pending === 'resultaten'}
                    onOpen={readsResultaten ? setOpenResultaten : undefined}
                    onChange={(next) => void commitResultaten(next)}
                  />
                </div>
                <ResultatenRecordDrawer
                  recordId={openResultaten}
                  onClose={() => setOpenResultaten(null)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Creatives'}
                icon={<Link2 />}
                error={errors.creatives}
              >
                <div className="px-2 py-1">
                  <LinkedRecordPicker
                    id="drawer-creatives"
                    multiple={true}
                    searchable
                    value={creatives}
                    load={linkLoader(options.creatives)}
                    disabled={locked || pending === 'creatives'}
                    onOpen={readsCreatives ? setOpenCreatives : undefined}
                    onChange={(next) => void commitCreatives(next)}
                  />
                </div>
                <CreativesRecordDrawer
                  recordId={openCreatives}
                  onClose={() => setOpenCreatives(null)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Leadmaanden'}
                icon={<Link2 />}
                error={errors.leadmaanden}
              >
                <div className="px-2 py-1">
                  <LinkedRecordPicker
                    id="drawer-leadmaanden"
                    multiple={true}
                    searchable
                    value={leadmaanden}
                    load={linkLoader(options.leadmaanden)}
                    disabled={locked || pending === 'leadmaanden'}
                    onOpen={readsLeadmaanden ? setOpenLeadmaanden : undefined}
                    onChange={(next) => void commitLeadmaanden(next)}
                  />
                </div>
                <LeadmaandenRecordDrawer
                  recordId={openLeadmaanden}
                  onClose={() => setOpenLeadmaanden(null)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Taken'}
                icon={<Link2 />}
                error={errors.taken}
              >
                <div className="px-2 py-1">
                  <LinkedRecordPicker
                    id="drawer-taken"
                    multiple={true}
                    searchable
                    value={taken}
                    load={linkLoader(options.taken)}
                    disabled={locked || pending === 'taken'}
                    onOpen={readsTaken ? setOpenTaken : undefined}
                    onChange={(next) => void commitTaken(next)}
                  />
                </div>
                <TakenRecordDrawer
                  recordId={openTaken}
                  onClose={() => setOpenTaken(null)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Logboek'}
                icon={<Link2 />}
                error={errors.logboek}
              >
                <div className="px-2 py-1">
                  <LinkedRecordPicker
                    id="drawer-logboek"
                    multiple={true}
                    searchable
                    value={logboek}
                    load={linkLoader(options.logboek)}
                    disabled={locked || pending === 'logboek'}
                    onOpen={readsLogboek ? setOpenLogboek : undefined}
                    onChange={(next) => void commitLogboek(next)}
                  />
                </div>
                <LogboekRecordDrawer
                  recordId={openLogboek}
                  onClose={() => setOpenLogboek(null)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Klantupdates'}
                icon={<Link2 />}
                error={errors.klantupdates}
              >
                <div className="px-2 py-1">
                  <LinkedRecordPicker
                    id="drawer-klantupdates"
                    multiple={true}
                    searchable
                    value={klantupdates}
                    load={linkLoader(options.klantupdates)}
                    disabled={locked || pending === 'klantupdates'}
                    onOpen={readsKlantupdates ? setOpenKlantupdates : undefined}
                    onChange={(next) => void commitKlantupdates(next)}
                  />
                </div>
                <KlantupdatesRecordDrawer
                  recordId={openKlantupdates}
                  onClose={() => setOpenKlantupdates(null)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Content'}
                icon={<Link2 />}
                error={errors.content}
              >
                <div className="px-2 py-1">
                  <LinkedRecordPicker
                    id="drawer-content"
                    multiple={true}
                    searchable
                    value={content}
                    load={linkLoader(options.content)}
                    disabled={locked || pending === 'content'}
                    onOpen={readsContent ? setOpenContent : undefined}
                    onChange={(next) => void commitContent(next)}
                  />
                </div>
                <ContentRecordDrawer
                  recordId={openContent}
                  onClose={() => setOpenContent(null)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Learnings'}
                icon={<Link2 />}
                error={errors.learnings}
              >
                <div className="px-2 py-1">
                  <LinkedRecordPicker
                    id="drawer-learnings"
                    multiple={true}
                    searchable
                    value={learnings}
                    load={linkLoader(options.learnings)}
                    disabled={locked || pending === 'learnings'}
                    onOpen={readsLearnings ? setOpenLearnings : undefined}
                    onChange={(next) => void commitLearnings(next)}
                  />
                </div>
                <LearningsRecordDrawer
                  recordId={openLearnings}
                  onClose={() => setOpenLearnings(null)}
                />
              </PropertyRow>
            </div>
          </section>
          <section className="space-y-2 border-t pt-6">
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Numbers and dates
            </p>
            <div className="space-y-0.5">
              <PropertyRow
                label={'Contract start'}
                icon={<Calendar />}
                error={errors.contractStart}
              >
                <InlineDate
                  aria-label={'Contract start'}
                  value={contractStart}
                  placeholder={'Set contract start'}
                  disabled={locked || pending === 'contractStart'}
                  onChange={(next) => void commitContractStart(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Contract eind'}
                icon={<Calendar />}
                error={errors.contractEind}
              >
                <InlineDate
                  aria-label={'Contract eind'}
                  value={contractEind}
                  placeholder={'Set contract eind'}
                  disabled={locked || pending === 'contractEind'}
                  onChange={(next) => void commitContractEind(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'Contractwaarde'}
                icon={<Hash />}
                error={errors.contractwaarde}
              >
                <div className="px-2 py-1">
                  <NumberInput
                    id="drawer-contractwaarde"
                    value={contractwaarde}
                    precision={0}
                    prefix="€"
                    disabled={locked || pending === 'contractwaarde'}
                    onBlur={() => void commitContractwaarde()}
                    onChange={(next) => setContractwaarde(next)}
                  />
                </div>
              </PropertyRow>
              <PropertyRow
                label={'Adbudget'}
                icon={<Hash />}
                error={errors.adbudget}
              >
                <div className="px-2 py-1">
                  <NumberInput
                    id="drawer-adbudget"
                    value={adbudget}
                    precision={0}
                    prefix="€"
                    disabled={locked || pending === 'adbudget'}
                    onBlur={() => void commitAdbudget()}
                    onChange={(next) => setAdbudget(next)}
                  />
                </div>
              </PropertyRow>
              <PropertyRow
                label={'Standaard dealwaarde'}
                icon={<Hash />}
                error={errors.standaardDealwaarde}
              >
                <div className="px-2 py-1">
                  <NumberInput
                    id="drawer-standaardDealwaarde"
                    value={standaardDealwaarde}
                    precision={0}
                    prefix="€"
                    disabled={locked || pending === 'standaardDealwaarde'}
                    onBlur={() => void commitStandaardDealwaarde()}
                    onChange={(next) => setStandaardDealwaarde(next)}
                  />
                </div>
              </PropertyRow>
              <PropertyRow
                label={'Risicoscore'}
                icon={<Hash />}
                error={errors.risicoscore}
              >
                <div className="px-2 py-1">
                  <NumberInput
                    id="drawer-risicoscore"
                    value={risicoscore}
                    precision={0}
                    disabled={locked || pending === 'risicoscore'}
                    onBlur={() => void commitRisicoscore()}
                    onChange={(next) => setRisicoscore(next)}
                  />
                </div>
              </PropertyRow>
              <PropertyRow
                label={'Meta data t/m'}
                icon={<Calendar />}
                error={errors.metaDataTM}
              >
                <InlineDate
                  aria-label={'Meta data t/m'}
                  value={metaDataTM}
                  placeholder={'Set meta data t/m'}
                  disabled={locked || pending === 'metaDataTM'}
                  onChange={(next) => void commitMetaDataTM(next)}
                />
              </PropertyRow>
              <PropertyRow
                label={'GHL data t/m'}
                icon={<Calendar />}
                error={errors.gHLDataTM}
              >
                <InlineDate
                  aria-label={'GHL data t/m'}
                  value={gHLDataTM}
                  placeholder={'Set ghl data t/m'}
                  disabled={locked || pending === 'gHLDataTM'}
                  onChange={(next) => void commitGHLDataTM(next)}
                />
              </PropertyRow>
              {'lastModified' in record && (
                <PropertyRow label={'Last Modified'} icon={<Calendar />}>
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
            <p className="px-2 text-xs text-muted-foreground">Risico-redenen</p>
            <InlineText
              aria-label={'Risico-redenen'}
              value={risicoRedenen}
              placeholder={'Add risico-redenen'}
              multiline
              disabled={locked || pending === 'risicoRedenen'}
              onCommit={(incoming) => void commitRisicoRedenen(incoming)}
            />
            {errors.risicoRedenen ? (
              <div className="px-2 pt-1">
                <FieldError>{errors.risicoRedenen}</FieldError>
              </div>
            ) : null}
          </section>
          <section className="space-y-1">
            <p className="px-2 text-xs text-muted-foreground">Signalen</p>
            <InlineText
              aria-label={'Signalen'}
              value={signalen}
              placeholder={'Add signalen'}
              multiline
              disabled={locked || pending === 'signalen'}
              onCommit={(incoming) => void commitSignalen(incoming)}
            />
            {errors.signalen ? (
              <div className="px-2 pt-1">
                <FieldError>{errors.signalen}</FieldError>
              </div>
            ) : null}
          </section>
          <section className="space-y-1">
            <p className="px-2 text-xs text-muted-foreground">Datagaten</p>
            <InlineText
              aria-label={'Datagaten'}
              value={datagaten}
              placeholder={'Add datagaten'}
              multiline
              disabled={locked || pending === 'datagaten'}
              onCommit={(incoming) => void commitDatagaten(incoming)}
            />
            {errors.datagaten ? (
              <div className="px-2 pt-1">
                <FieldError>{errors.datagaten}</FieldError>
              </div>
            ) : null}
          </section>
          <section className="space-y-1">
            <p className="px-2 text-xs text-muted-foreground">Notities</p>
            <InlineText
              aria-label={'Notities'}
              value={notities}
              placeholder={'Add notities'}
              multiline
              disabled={locked || pending === 'notities'}
              onCommit={(incoming) => void commitNotities(incoming)}
            />
            {errors.notities ? (
              <div className="px-2 pt-1">
                <FieldError>{errors.notities}</FieldError>
              </div>
            ) : null}
          </section>
        </div>
        <ContentRecords recordId={record.id} title={title} via="klant" />
        <CreativesRecords recordId={record.id} title={title} via="klant" />
        <KlantupdatesRecords recordId={record.id} title={title} via="klant" />
        <LeadmaandenRecords recordId={record.id} title={title} via="klant" />
        <LearningsRecords recordId={record.id} title={title} via="klant" />
        <LogboekRecords recordId={record.id} title={title} via="klant" />
        <ResultatenRecords recordId={record.id} title={title} via="klant" />
        <TakenRecords recordId={record.id} title={title} via="klant" />
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Delete this klanten?"
        description={`“${title === '' ? 'Untitled' : title}” and everything on it will be removed. This cannot be undone.`}
        pending={pending === 'delete'}
        onConfirm={() => void confirmDelete()}
      />
    </>
  )
}
