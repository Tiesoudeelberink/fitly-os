import { useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { toast } from 'sonner'
import { AddDialog } from '#/components/kit/add-dialog.tsx'
import { PillDate, PillSelect } from '#/components/kit/pill-select.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { Input } from '#/components/ui/input.tsx'
import { FIELDS, createItem } from '#/server/klantupdates.ts'
import type { Options } from '#/server/klantupdates.ts'

/**
 * The Add button a list page header owns, and the quick-capture window it opens: a large name line, the
 * long texts as plain areas under it, a row of compact pills for the status, each single choice, each
 * single link and each date, and the rest of the fields as a small grid below. Ctrl or ⌘ + Enter creates;
 * "Create more" keeps the window open, with the pills as they were, for the next one.
 *
 * It writes through the entity's own create, from its server module, so the page only renders it and
 * refreshes its loader when `onCreated` fires. A failure keeps what was typed and says so beside the
 * button; a success closes the window with a toast. With a status, a new record starts on the first choice.
 */

/**
 * The words of the Add window, as the kit's AddDialog names them. An app made before the kit took them
 * keeps an older AddDialog. So this file names them itself, and passes `labels` only when a page sets them.
 */
type DialogLabels = Partial<
  Record<
    | 'trigger'
    | 'title'
    | 'description'
    | 'submit'
    | 'pending'
    | 'createMore'
    | 'shortcut',
    string
  >
>

/** What a new record starts with: the record whose section opened this dialog, as the link to it, or any field. */
export type DialogDefaults = Partial<{
  title: string
  status: string | null
  klant: { id: string; label: string } | null
  soort: { id: string; label: string } | null
  periodeVan: string | null
  periodeTotEnMet: string | null
  tekst: string
  verstuurdOp: string | null
}>

const UPDATE_LABELS = {
  trigger: 'Nieuwe update',
  title: 'Nieuwe update',
  description: 'Schrijf een week- of maandupdate voor de klant.',
  submit: 'Update aanmaken',
  pending: 'Aanmaken…',
  createMore: 'Nog een update toevoegen',
  shortcut: 'Ctrl of ⌘ + Enter',
}

export function KlantupdatesCreateDialog({
  options = {},
  defaults = {},
  trigger = 'primary',
  // Named apart: a linked field's generated code has its own `labels`.
  labels: dialogLabels,
  onCreated,
}: {
  /** What each choice and linked field picks from, loaded by the page. */
  options?: Options
  /** Values the form starts with, such as the link to the record this dialog was opened from. */
  defaults?: DialogDefaults
  /** How the button opening it reads: the page's own action, or a smaller one beside a related section's heading. */
  trigger?: 'primary' | 'secondary'
  /** The words of the Add window, for this page only. */
  labels?: DialogLabels
  /** After a create, with the new record's id: the page reads its rows again, and may open it. */
  onCreated?: (recordId: string) => void | Promise<void>
}) {
  const create = useServerFn(createItem)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState(defaults.title ?? '')
  const [picked, setStatus] = useState(defaults.status ?? null)
  // The first choice until one is picked: the choices can arrive after the dialog mounts.
  const status = picked ?? options.status?.[0]?.id ?? null
  const [klant, setKlant] = useState<{ id: string; label: string } | null>(
    defaults.klant ?? null,
  )
  const [soort, setSoort] = useState<{ id: string; label: string } | null>(
    defaults.soort ?? null,
  )
  const [periodeVan, setPeriodeVan] = useState<string | null>(
    defaults.periodeVan ?? null,
  )
  const [periodeTotEnMet, setPeriodeTotEnMet] = useState<string | null>(
    defaults.periodeTotEnMet ?? null,
  )
  const [tekst, setTekst] = useState(defaults.tekst ?? '')
  const [verstuurdOp, setVerstuurdOp] = useState<string | null>(
    defaults.verstuurdOp ?? null,
  )
  const [createMore, setCreateMore] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  async function submit() {
    if (title.trim() === '') {
      setErrorMsg('Geef de update eerst een titel')
      return
    }
    setSaving(true)
    setErrorMsg('')
    try {
      const newRecord = await create({
        data: {
          title: title.trim(),
          status,
          klant: klant === null ? null : klant.id,
          soort: soort === null ? null : soort.id,
          periodeVan,
          periodeTotEnMet,
          tekst,
          verstuurdOp,
        },
      })
      toast('Update aangemaakt')
      setTitle(defaults.title ?? '')
      setTekst('')
      // Creating more keeps the pills and the rest as they were: the next record is usually alike.
      if (!createMore) {
        setStatus(defaults.status ?? null)
        setKlant(defaults.klant ?? null)
        setSoort(defaults.soort ?? null)
        setPeriodeVan(defaults.periodeVan ?? null)
        setPeriodeTotEnMet(defaults.periodeTotEnMet ?? null)
        setTekst(defaults.tekst ?? '')
        setVerstuurdOp(defaults.verstuurdOp ?? null)
        setOpen(false)
      }
      await onCreated?.(newRecord.id)
    } catch (err) {
      // A refusal of the app's own checks is written for the visitor, so it shows. An SDK failure starts with
      // "datasource " and is for developers: the visitor reads a plain line, and the console keeps the cause.
      console.error(err)
      const message = err instanceof Error ? err.message : ''
      setErrorMsg(
        message === '' || message.startsWith('datasource ')
          ? 'Update aanmaken is niet gelukt. Probeer het opnieuw.'
          : message,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <AddDialog
      placement="top"
      singular="update"
      labels={{ ...UPDATE_LABELS, ...dialogLabels }}
      trigger={trigger}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setErrorMsg('')
      }}
      saving={saving}
      error={errorMsg}
      createMore={createMore}
      onCreateMoreChange={setCreateMore}
      onSubmit={submit}
      noValidate
    >
      <div className="space-y-3">
        <Input
          aria-label={FIELDS.title.name}
          value={title}
          autoFocus
          placeholder={FIELDS.title.name}
          onChange={(event) => {
            setTitle(event.target.value)
            if (errorMsg !== '') setErrorMsg('')
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey)
              event.preventDefault()
          }}
        />
        <Textarea
          aria-label={'Tekst'}
          value={tekst}
          placeholder={'Schrijf hier de update voor de klant'}
          onChange={(event) => setTekst(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pt-3 pb-1">
        {FIELDS.status && (
          <PillSelect
            label="Status"
            value={status}
            choices={options.status ?? []}
            onChange={(next) => setStatus(next?.id ?? null)}
          />
        )}
        <PillSelect
          label={'Klant'}
          value={klant?.id ?? null}
          choices={options.klant ?? []}
          noneLabel={'Klant'}
          onChange={setKlant}
        />
        <PillSelect
          label={'Soort'}
          value={soort?.id ?? null}
          choices={options.soort ?? []}
          noneLabel={'Soort'}
          onChange={setSoort}
        />
        <PillDate
          label={'Periode van'}
          value={periodeVan}
          onChange={setPeriodeVan}
        />
        <PillDate
          label={'Periode tot en met'}
          value={periodeTotEnMet}
          onChange={setPeriodeTotEnMet}
        />
      </div>
    </AddDialog>
  )
}
