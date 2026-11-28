import { useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { toast } from 'sonner'
import { AddDialog } from '#/components/kit/add-dialog.tsx'
import { Field, FieldError, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import { SelectInput } from '#/components/fields/SelectInput.tsx'
import { RadioGroup, RadioGroupItem } from '#/components/ui/radio-group.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { LinkedRecordPicker } from '#/components/fields/LinkedRecordPicker.tsx'
import { DateInput } from '#/components/fields/DateInput.tsx'
import { NumberInput } from '#/components/fields/NumberInput.tsx'
import { Globe } from 'lucide-react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '#/components/ui/input-group.tsx'
import { linkLoader } from '#/lib/field-values.ts'
import { FIELDS, createItem } from '#/server/klanten.ts'
import type { Options } from '#/server/klanten.ts'

/**
 * The Add button a list page header owns, and the form it opens: a labelled input per field, two to a
 * row, the name first across the row and each long text last across it. Ctrl or ⌘ + Enter creates;
 * "Create more" keeps the window open for the next one. It clears the name and each long text, and
 * keeps the other fields as they were.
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
  type: { id: string; label: string } | null
  plaats: string
  mediaBuyer: { id: string; label: string } | null
  contractStart: string | null
  contractEind: string | null
  contractwaarde: number | null
  adbudget: number | null
  standaardDealwaarde: number | null
  garantie: string
  aanbod: string
  verlenging: { id: string; label: string } | null
  risico: { id: string; label: string } | null
  risicoscore: number | null
  risicoRedenen: string
  signalen: string
  datagaten: string
  metaDataTM: string | null
  gHLDataTM: string | null
  notities: string
  driveMap: string
  fITLYOSID: string
  resultaten: Array<{ id: string; label: string }>
  creatives: Array<{ id: string; label: string }>
  leadmaanden: Array<{ id: string; label: string }>
  taken: Array<{ id: string; label: string }>
  logboek: Array<{ id: string; label: string }>
  klantupdates: Array<{ id: string; label: string }>
  content: Array<{ id: string; label: string }>
  learnings: Array<{ id: string; label: string }>
}>

export function KlantenCreateDialog({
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
  const [type, setType] = useState<{ id: string; label: string } | null>(
    defaults.type ?? null,
  )
  const [plaats, setPlaats] = useState(defaults.plaats ?? '')
  const [mediaBuyer, setMediaBuyer] = useState<{
    id: string
    label: string
  } | null>(defaults.mediaBuyer ?? null)
  const [contractStart, setContractStart] = useState<string | null>(
    defaults.contractStart ?? null,
  )
  const [contractEind, setContractEind] = useState<string | null>(
    defaults.contractEind ?? null,
  )
  const [contractwaarde, setContractwaarde] = useState<number | null>(
    defaults.contractwaarde ?? null,
  )
  const [adbudget, setAdbudget] = useState<number | null>(
    defaults.adbudget ?? null,
  )
  const [standaardDealwaarde, setStandaardDealwaarde] = useState<number | null>(
    defaults.standaardDealwaarde ?? null,
  )
  const [garantie, setGarantie] = useState(defaults.garantie ?? '')
  const [aanbod, setAanbod] = useState(defaults.aanbod ?? '')
  const [verlenging, setVerlenging] = useState<{
    id: string
    label: string
  } | null>(defaults.verlenging ?? null)
  const [risico, setRisico] = useState<{ id: string; label: string } | null>(
    defaults.risico ?? null,
  )
  const [risicoscore, setRisicoscore] = useState<number | null>(
    defaults.risicoscore ?? null,
  )
  const [risicoRedenen, setRisicoRedenen] = useState(
    defaults.risicoRedenen ?? '',
  )
  const [signalen, setSignalen] = useState(defaults.signalen ?? '')
  const [datagaten, setDatagaten] = useState(defaults.datagaten ?? '')
  const [metaDataTM, setMetaDataTM] = useState<string | null>(
    defaults.metaDataTM ?? null,
  )
  const [gHLDataTM, setGHLDataTM] = useState<string | null>(
    defaults.gHLDataTM ?? null,
  )
  const [notities, setNotities] = useState(defaults.notities ?? '')
  const [driveMap, setDriveMap] = useState(defaults.driveMap ?? '')
  const [fITLYOSID, setFITLYOSID] = useState(defaults.fITLYOSID ?? '')
  const [resultaten, setResultaten] = useState<
    Array<{ id: string; label: string }>
  >(defaults.resultaten ?? [])
  const [creatives, setCreatives] = useState<
    Array<{ id: string; label: string }>
  >(defaults.creatives ?? [])
  const [leadmaanden, setLeadmaanden] = useState<
    Array<{ id: string; label: string }>
  >(defaults.leadmaanden ?? [])
  const [taken, setTaken] = useState<Array<{ id: string; label: string }>>(
    defaults.taken ?? [],
  )
  const [logboek, setLogboek] = useState<Array<{ id: string; label: string }>>(
    defaults.logboek ?? [],
  )
  const [klantupdates, setKlantupdates] = useState<
    Array<{ id: string; label: string }>
  >(defaults.klantupdates ?? [])
  const [content, setContent] = useState<Array<{ id: string; label: string }>>(
    defaults.content ?? [],
  )
  const [learnings, setLearnings] = useState<
    Array<{ id: string; label: string }>
  >(defaults.learnings ?? [])
  const [tried, setTried] = useState(false)
  const problems: Partial<Record<string, string>> = {}
  if (title.trim() === '') problems.title = `${FIELDS.title.name} is verplicht`
  if (
    driveMap.trim() !== '' &&
    !/^(https?:\/\/)?([^\s./?#@:]+\.)+[^\s./?#@:\d]{2,}(:\d{1,5})?([/?#]\S*)?$/.test(
      driveMap.trim(),
    )
  )
    problems.driveMap = 'Enter a valid web address'
  const invalid: Partial<Record<string, string>> = tried ? problems : {}
  const [createMore, setCreateMore] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  async function submit() {
    setTried(true)
    if (Object.keys(problems).length > 0) return
    setSaving(true)
    setErrorMsg('')
    try {
      const newRecord = await create({
        data: {
          title: title.trim(),
          status,
          type: type === null ? null : type.id,
          plaats,
          mediaBuyer: mediaBuyer === null ? null : mediaBuyer.id,
          contractStart,
          contractEind,
          contractwaarde,
          adbudget,
          standaardDealwaarde,
          garantie,
          aanbod,
          verlenging: verlenging === null ? null : verlenging.id,
          risico: risico === null ? null : risico.id,
          risicoscore,
          risicoRedenen,
          signalen,
          datagaten,
          metaDataTM,
          gHLDataTM,
          notities,
          driveMap,
          fITLYOSID,
          resultaten: resultaten.map((link) => link.id),
          creatives: creatives.map((link) => link.id),
          leadmaanden: leadmaanden.map((link) => link.id),
          taken: taken.map((link) => link.id),
          logboek: logboek.map((link) => link.id),
          klantupdates: klantupdates.map((link) => link.id),
          content: content.map((link) => link.id),
          learnings: learnings.map((link) => link.id),
        },
      })
      toast('Klant toegevoegd')
      setTried(false)
      setTitle(defaults.title ?? '')
      setRisicoRedenen('')
      setSignalen('')
      setDatagaten('')
      setNotities('')
      // Creating more keeps the other fields as they were: the next record is usually alike.
      if (!createMore) {
        setStatus(defaults.status ?? null)
        setType(defaults.type ?? null)
        setPlaats(defaults.plaats ?? '')
        setMediaBuyer(defaults.mediaBuyer ?? null)
        setContractStart(defaults.contractStart ?? null)
        setContractEind(defaults.contractEind ?? null)
        setContractwaarde(defaults.contractwaarde ?? null)
        setAdbudget(defaults.adbudget ?? null)
        setStandaardDealwaarde(defaults.standaardDealwaarde ?? null)
        setGarantie(defaults.garantie ?? '')
        setAanbod(defaults.aanbod ?? '')
        setVerlenging(defaults.verlenging ?? null)
        setRisico(defaults.risico ?? null)
        setRisicoscore(defaults.risicoscore ?? null)
        setRisicoRedenen(defaults.risicoRedenen ?? '')
        setSignalen(defaults.signalen ?? '')
        setDatagaten(defaults.datagaten ?? '')
        setMetaDataTM(defaults.metaDataTM ?? null)
        setGHLDataTM(defaults.gHLDataTM ?? null)
        setNotities(defaults.notities ?? '')
        setDriveMap(defaults.driveMap ?? '')
        setFITLYOSID(defaults.fITLYOSID ?? '')
        setResultaten(defaults.resultaten ?? [])
        setCreatives(defaults.creatives ?? [])
        setLeadmaanden(defaults.leadmaanden ?? [])
        setTaken(defaults.taken ?? [])
        setLogboek(defaults.logboek ?? [])
        setKlantupdates(defaults.klantupdates ?? [])
        setContent(defaults.content ?? [])
        setLearnings(defaults.learnings ?? [])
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
          ? 'Kon deze klant niet toevoegen. Probeer het opnieuw.'
          : message,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <AddDialog
      singular="klant"
      {...(dialogLabels === undefined ? {} : { labels: dialogLabels })}
      trigger={trigger}
      hint={`Alleen ${FIELDS.title.name} is verplicht.`}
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
      <div className="grid gap-4 py-1 sm:grid-cols-2">
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="new-title">{FIELDS.title.name}</FieldLabel>
          <Input
            id="new-title"
            value={title}
            autoFocus
            autoComplete="off"
            aria-invalid={invalid.title !== undefined}
            onChange={(event) => {
              setTitle(event.target.value)
              if (errorMsg !== '') setErrorMsg('')
            }}
          />
          <FieldError>{invalid.title}</FieldError>
        </Field>
        {FIELDS.status && (
          <Field>
            <FieldLabel htmlFor="new-status">{FIELDS.status.name}</FieldLabel>
            <SelectInput
              id="new-status"
              value={status ?? ''}
              options={options.status ?? []}
              clearable={false}
              onChange={(next) => setStatus(next)}
            />
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="new-type">Type</FieldLabel>
          <SelectInput
            id="new-type"
            value={type?.id ?? ''}
            options={options.type ?? []}
            onChange={(next) =>
              setType(
                (options.type ?? []).find((choice) => choice.id === next) ??
                  null,
              )
            }
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-plaats">Plaats</FieldLabel>
          <Input
            id="new-plaats"
            value={plaats}
            onChange={(event) => setPlaats(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-mediaBuyer">Media buyer</FieldLabel>
          <LinkedRecordPicker
            id="new-mediaBuyer"
            multiple={false}
            searchable
            value={mediaBuyer === null ? [] : [mediaBuyer]}
            load={linkLoader(options.mediaBuyer)}
            onChange={(next) => setMediaBuyer(next[0] ?? null)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-contractStart">Contract start</FieldLabel>
          <DateInput
            id="new-contractStart"
            value={contractStart ?? ''}
            onChange={(next) => setContractStart(next === '' ? null : next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-contractEind">Contract eind</FieldLabel>
          <DateInput
            id="new-contractEind"
            value={contractEind ?? ''}
            onChange={(next) => setContractEind(next === '' ? null : next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-contractwaarde">Contractwaarde</FieldLabel>
          <NumberInput
            id="new-contractwaarde"
            value={contractwaarde}
            precision={0}
            prefix="€"
            onChange={(next) => setContractwaarde(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-adbudget">Adbudget</FieldLabel>
          <NumberInput
            id="new-adbudget"
            value={adbudget}
            precision={0}
            prefix="€"
            onChange={(next) => setAdbudget(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-standaardDealwaarde">
            Standaard dealwaarde
          </FieldLabel>
          <NumberInput
            id="new-standaardDealwaarde"
            value={standaardDealwaarde}
            precision={0}
            prefix="€"
            onChange={(next) => setStandaardDealwaarde(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-garantie">Garantie</FieldLabel>
          <Input
            id="new-garantie"
            value={garantie}
            onChange={(event) => setGarantie(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-aanbod">Aanbod</FieldLabel>
          <Input
            id="new-aanbod"
            value={aanbod}
            onChange={(event) => setAanbod(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel id="new-verlenging-label">Verlenging</FieldLabel>
          <RadioGroup
            aria-labelledby="new-verlenging-label"
            className="flex flex-wrap gap-x-4 gap-y-2"
            value={verlenging?.id ?? ''}
            onValueChange={(next) =>
              setVerlenging(
                (options.verlenging ?? []).find(
                  (choice) => choice.id === next,
                ) ?? null,
              )
            }
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem id="new-verlenging-none" value="" />
              <FieldLabel htmlFor="new-verlenging-none" className="font-normal">
                None
              </FieldLabel>
            </div>
            {(options.verlenging ?? []).map((choice) => (
              <div key={choice.id} className="flex items-center gap-2">
                <RadioGroupItem
                  id={`new-verlenging-${choice.id}`}
                  value={choice.id}
                />
                <FieldLabel
                  htmlFor={`new-verlenging-${choice.id}`}
                  className="font-normal"
                >
                  {choice.label}
                </FieldLabel>
              </div>
            ))}
          </RadioGroup>
        </Field>
        <Field>
          <FieldLabel id="new-risico-label">Risico</FieldLabel>
          <RadioGroup
            aria-labelledby="new-risico-label"
            className="flex flex-wrap gap-x-4 gap-y-2"
            value={risico?.id ?? ''}
            onValueChange={(next) =>
              setRisico(
                (options.risico ?? []).find((choice) => choice.id === next) ??
                  null,
              )
            }
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem id="new-risico-none" value="" />
              <FieldLabel htmlFor="new-risico-none" className="font-normal">
                None
              </FieldLabel>
            </div>
            {(options.risico ?? []).map((choice) => (
              <div key={choice.id} className="flex items-center gap-2">
                <RadioGroupItem
                  id={`new-risico-${choice.id}`}
                  value={choice.id}
                />
                <FieldLabel
                  htmlFor={`new-risico-${choice.id}`}
                  className="font-normal"
                >
                  {choice.label}
                </FieldLabel>
              </div>
            ))}
          </RadioGroup>
        </Field>
        <Field>
          <FieldLabel htmlFor="new-risicoscore">Risicoscore</FieldLabel>
          <NumberInput
            id="new-risicoscore"
            value={risicoscore}
            precision={0}
            onChange={(next) => setRisicoscore(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-metaDataTM">Meta data t/m</FieldLabel>
          <DateInput
            id="new-metaDataTM"
            value={metaDataTM ?? ''}
            onChange={(next) => setMetaDataTM(next === '' ? null : next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-gHLDataTM">GHL data t/m</FieldLabel>
          <DateInput
            id="new-gHLDataTM"
            value={gHLDataTM ?? ''}
            onChange={(next) => setGHLDataTM(next === '' ? null : next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-driveMap">Drive-map</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <Globe />
            </InputGroupAddon>
            <InputGroupInput
              id="new-driveMap"
              inputMode="url"
              value={driveMap}
              placeholder="example.com"
              aria-invalid={invalid.driveMap !== undefined}
              onChange={(event) => setDriveMap(event.target.value)}
            />
          </InputGroup>
          <FieldError>{invalid.driveMap}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor="new-resultaten">Resultaten</FieldLabel>
          <LinkedRecordPicker
            id="new-resultaten"
            multiple={true}
            searchable
            value={resultaten}
            load={linkLoader(options.resultaten)}
            onChange={(next) => setResultaten(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-creatives">Creatives</FieldLabel>
          <LinkedRecordPicker
            id="new-creatives"
            multiple={true}
            searchable
            value={creatives}
            load={linkLoader(options.creatives)}
            onChange={(next) => setCreatives(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-leadmaanden">Leadmaanden</FieldLabel>
          <LinkedRecordPicker
            id="new-leadmaanden"
            multiple={true}
            searchable
            value={leadmaanden}
            load={linkLoader(options.leadmaanden)}
            onChange={(next) => setLeadmaanden(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-taken">Taken</FieldLabel>
          <LinkedRecordPicker
            id="new-taken"
            multiple={true}
            searchable
            value={taken}
            load={linkLoader(options.taken)}
            onChange={(next) => setTaken(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-logboek">Logboek</FieldLabel>
          <LinkedRecordPicker
            id="new-logboek"
            multiple={true}
            searchable
            value={logboek}
            load={linkLoader(options.logboek)}
            onChange={(next) => setLogboek(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-klantupdates">Klantupdates</FieldLabel>
          <LinkedRecordPicker
            id="new-klantupdates"
            multiple={true}
            searchable
            value={klantupdates}
            load={linkLoader(options.klantupdates)}
            onChange={(next) => setKlantupdates(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-content">Content</FieldLabel>
          <LinkedRecordPicker
            id="new-content"
            multiple={true}
            searchable
            value={content}
            load={linkLoader(options.content)}
            onChange={(next) => setContent(next)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-learnings">Learnings</FieldLabel>
          <LinkedRecordPicker
            id="new-learnings"
            multiple={true}
            searchable
            value={learnings}
            load={linkLoader(options.learnings)}
            onChange={(next) => setLearnings(next)}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="new-risicoRedenen">Risico-redenen</FieldLabel>
          <Textarea
            id="new-risicoRedenen"
            value={risicoRedenen}
            rows={3}
            onChange={(event) => setRisicoRedenen(event.target.value)}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="new-signalen">Signalen</FieldLabel>
          <Textarea
            id="new-signalen"
            value={signalen}
            rows={3}
            onChange={(event) => setSignalen(event.target.value)}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="new-datagaten">Datagaten</FieldLabel>
          <Textarea
            id="new-datagaten"
            value={datagaten}
            rows={3}
            onChange={(event) => setDatagaten(event.target.value)}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="new-notities">Notities</FieldLabel>
          <Textarea
            id="new-notities"
            value={notities}
            rows={3}
            onChange={(event) => setNotities(event.target.value)}
          />
        </Field>
      </div>
    </AddDialog>
  )
}
