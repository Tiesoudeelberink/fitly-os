import { useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { toast } from 'sonner'
import { AddDialog } from '#/components/kit/add-dialog.tsx'
import { PillSelect } from '#/components/kit/pill-select.tsx'
import { Field, FieldError, FieldLabel } from '#/components/ui/field.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { Globe } from 'lucide-react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '#/components/ui/input-group.tsx'
import { Input } from '#/components/ui/input.tsx'
import { FIELDS, createItem } from '#/server/learnings.ts'
import type { Options } from '#/server/learnings.ts'

/**
 * The add button and its window for the Knowledge Hub. Bewijsniveau is required when Soort is Learning
 * (the server checks it again). The FITLY OS ID is not asked: it is set by the sync, not typed.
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

/** What a new record starts with, such as the link to the record whose section opened this dialog. */
export type DialogDefaults = Partial<{
  title: string
  status: string | null
  soort: { id: string; label: string } | null
  bewijsniveau: { id: string; label: string } | null
  tekst: string
  klant: { id: string; label: string } | null
  tags: string
  link: string
  fITLYOSID: string
}>

const DIALOG_LABELS: DialogLabels = {
  trigger: 'Toevoegen',
  title: 'Nieuw item in de Knowledge Hub',
  submit: 'Opslaan',
  pending: 'Opslaan…',
  createMore: 'Nog een toevoegen',
}

export function LearningsCreateDialog({
  options = {},
  defaults = {},
  trigger = 'primary',
  labels: dialogLabels,
  onCreated,
}: {
  options?: Options
  defaults?: DialogDefaults
  trigger?: 'primary' | 'secondary'
  labels?: DialogLabels
  onCreated?: (recordId: string) => void | Promise<void>
}) {
  const create = useServerFn(createItem)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState(defaults.title ?? '')
  const [soort, setSoort] = useState<{ id: string; label: string } | null>(
    defaults.soort ?? null,
  )
  const [bewijsniveau, setBewijsniveau] = useState<{
    id: string
    label: string
  } | null>(defaults.bewijsniveau ?? null)
  const [tekst, setTekst] = useState(defaults.tekst ?? '')
  const [klant, setKlant] = useState<{ id: string; label: string } | null>(
    defaults.klant ?? null,
  )
  const [tags, setTags] = useState(defaults.tags ?? '')
  const [link, setLink] = useState(defaults.link ?? '')
  const [tried, setTried] = useState(false)
  const needsEvidence = soort?.label === 'Learning'
  const problems: Partial<Record<string, string>> = {}
  if (
    link.trim() !== '' &&
    !/^(https?:\/\/)?([^\s./?#@:]+\.)+[^\s./?#@:\d]{2,}(:\d{1,5})?([/?#]\S*)?$/.test(
      link.trim(),
    )
  )
    problems.link = 'Vul een geldig webadres in'
  if (needsEvidence && bewijsniveau === null)
    problems.bewijsniveau =
      'Kies een bewijsniveau: dat is verplicht bij een learning'
  const invalid: Partial<Record<string, string>> = tried ? problems : {}
  const [createMore, setCreateMore] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  async function submit() {
    if (title.trim() === '') {
      setErrorMsg('Geef het item eerst een titel')
      return
    }
    setTried(true)
    if (Object.keys(problems).length > 0) return
    setSaving(true)
    setErrorMsg('')
    try {
      const newRecord = await create({
        data: {
          title: title.trim(),
          status: null,
          soort: soort === null ? null : soort.id,
          bewijsniveau: bewijsniveau === null ? null : bewijsniveau.id,
          tekst,
          klant: klant === null ? null : klant.id,
          tags,
          link,
        },
      })
      toast('Toegevoegd aan de Knowledge Hub')
      setTried(false)
      setTitle(defaults.title ?? '')
      setTekst('')
      // Adding more keeps the choices as they were: the next item is usually alike.
      if (!createMore) {
        setSoort(defaults.soort ?? null)
        setBewijsniveau(defaults.bewijsniveau ?? null)
        setTekst(defaults.tekst ?? '')
        setKlant(defaults.klant ?? null)
        setTags(defaults.tags ?? '')
        setLink(defaults.link ?? '')
        setOpen(false)
      }
      await onCreated?.(newRecord.id)
    } catch (err) {
      console.error(err)
      const message = err instanceof Error ? err.message : ''
      setErrorMsg(
        message === '' || message.startsWith('datasource ')
          ? 'Opslaan is mislukt. Probeer het opnieuw.'
          : message,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <AddDialog
      placement="top"
      singular="item"
      labels={{ ...DIALOG_LABELS, ...dialogLabels }}
      trigger={trigger}
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setErrorMsg('')
        setTried(false)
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
          placeholder="Titel"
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
          aria-label="Tekst"
          value={tekst}
          placeholder="Tekst"
          onChange={(event) => setTekst(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pt-3 pb-1">
        <PillSelect
          label="Soort"
          value={soort?.id ?? null}
          choices={options.soort ?? []}
          noneLabel="Soort"
          onChange={setSoort}
        />
        <PillSelect
          label="Bewijsniveau"
          value={bewijsniveau?.id ?? null}
          choices={options.bewijsniveau ?? []}
          noneLabel={
            needsEvidence ? 'Bewijsniveau (verplicht)' : 'Bewijsniveau'
          }
          onChange={setBewijsniveau}
        />
        <PillSelect
          label="Klant"
          value={klant?.id ?? null}
          choices={options.klant ?? []}
          noneLabel="Klant"
          onChange={setKlant}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Bewezen alleen met data boven de testdrempel (€100 spend of 8 leads)
      </p>
      <FieldError>{invalid.bewijsniveau}</FieldError>
      <div className="mt-3 grid gap-3 border-t pt-4 pb-1 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="new-tags">Tags</FieldLabel>
          <Input
            id="new-tags"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-link">Link</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <Globe />
            </InputGroupAddon>
            <InputGroupInput
              id="new-link"
              inputMode="url"
              value={link}
              placeholder="voorbeeld.nl"
              aria-invalid={invalid.link !== undefined}
              onChange={(event) => setLink(event.target.value)}
            />
          </InputGroup>
          <FieldError>{invalid.link}</FieldError>
        </Field>
      </div>
    </AddDialog>
  )
}
