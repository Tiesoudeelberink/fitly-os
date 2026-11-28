import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { useState } from 'react'
import { PageHeader } from '#/components/kit/page-header.tsx'
import { Panel } from '#/components/kit/panel.tsx'
import { Button } from '#/components/ui/button.tsx'
import { importAccountsAndWeeks } from '#/lib/accounts-import.ts'

/**
 * The weekly import: the accounts overview from ClickUp and the week figures from Meta, as CSV or JSON.
 * The file is read in the browser into rows; the server updates accounts on their exact name and week
 * updates on Meta account + week, so nothing is created twice. The team's own note is never overwritten.
 */

const pageSettings = definePage({
  visibility: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
  title: 'Import',
})

export const Route = createFileRoute('/_app/import')({
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  component: ImportPage,
})

type Kind = 'accounts' | 'weekupdates'
type Parsed = { kind: Kind; rows: Array<Record<string, unknown>>; name: string }

/** A CSV with a header row; comma or semicolon, quoted fields with "" for a quote. */
function parseCsv(input: string): Array<Record<string, string>> {
  // A byte order mark at the start (Excel writes one) is not part of the first column's name.
  const textIn = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const firstLine = textIn.split(/\r?\n/, 1)[0] ?? ''
  const sep =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0)
      ? ';'
      : ','
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < textIn.length; i++) {
    const c = textIn[i]
    if (quoted) {
      if (c === '"') {
        if (textIn[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === sep) {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && textIn[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  const [header = [], ...body] = rows.filter((r) =>
    r.some((v) => v.trim() !== ''),
  )
  const keys = header.map((h) => h.trim().toLowerCase())
  return body.map((r) =>
    Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ''])),
  )
}

function kindOf(rows: Array<Record<string, unknown>>): Kind | null {
  const first = rows[0]
  if (first === undefined) return null
  if ('week' in first) return 'weekupdates'
  if ('archief' in first || 'status' in first) return 'accounts'
  return null
}

async function readFile(file: File): Promise<Parsed[]> {
  const content = await file.text()
  if (file.name.toLowerCase().endsWith('.json')) {
    const json: unknown = JSON.parse(content)
    if (Array.isArray(json)) {
      const rows = json as Array<Record<string, unknown>>
      const kind = kindOf(rows)
      if (kind === null) throw new Error(`${file.name}: onbekend formaat`)
      return [{ kind, rows, name: file.name }]
    }
    if (json !== null && typeof json === 'object') {
      const o = json as Record<string, unknown>
      const out: Parsed[] = []
      if (Array.isArray(o.accounts))
        out.push({
          kind: 'accounts',
          rows: o.accounts as Array<Record<string, unknown>>,
          name: file.name,
        })
      if (Array.isArray(o.weekupdates))
        out.push({
          kind: 'weekupdates',
          rows: o.weekupdates as Array<Record<string, unknown>>,
          name: file.name,
        })
      if (out.length > 0) return out
    }
    throw new Error(`${file.name}: onbekend formaat`)
  }
  const rows = parseCsv(content)
  const kind = kindOf(rows)
  if (kind === null)
    throw new Error(
      `${file.name}: onbekend formaat (kolom week of archief ontbreekt)`,
    )
  return [{ kind, rows, name: file.name }]
}

type Result = Awaited<ReturnType<typeof importAccountsAndWeeks>>

function ImportPage() {
  const run = useServerFn(importAccountsAndWeeks)
  const router = useRouter()
  const [parsed, setParsed] = useState<Parsed[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result | null>(null)

  const onFiles = async (files: FileList | null) => {
    setError(null)
    setResult(null)
    if (files === null) return
    try {
      const all = (await Promise.all([...files].map(readFile))).flat()
      setParsed(all)
    } catch (e) {
      setParsed([])
      setError(e instanceof Error ? e.message : 'Bestand niet te lezen')
    }
  }
  const accounts = parsed
    .filter((p) => p.kind === 'accounts')
    .flatMap((p) => p.rows)
  const weekupdates = parsed
    .filter((p) => p.kind === 'weekupdates')
    .flatMap((p) => p.rows)

  const start = async () => {
    setBusy(true)
    setError(null)
    try {
      const r = await run({
        data: {
          ...(accounts.length > 0 ? { accounts } : {}),
          ...(weekupdates.length > 0 ? { weekupdates } : {}),
        },
      })
      setResult(r)
      setParsed([])
      void router.invalidate()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import mislukt')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import"
        description="Lees de wekelijkse bestanden in: accounts.csv of .json (ClickUp-overzicht) en weekupdate.csv of .json (Meta). Alleen voor managers."
      />
      <Panel
        title="1. Kies bestanden"
        description="Je kunt beide bestanden tegelijk kiezen. Het type wordt herkend aan de kolommen."
      >
        <input
          type="file"
          multiple
          accept=".csv,.json,text/csv,application/json"
          onChange={(e) => void onFiles(e.target.files)}
          className="block text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm"
        />
        {parsed.length > 0 ? (
          <ul className="mt-4 space-y-1 text-sm">
            {parsed.map((p, i) => (
              <li key={`${p.name}-${i}`}>
                {p.name}: {p.rows.length}{' '}
                {p.kind === 'accounts' ? 'accounts' : 'weekupdates'}
              </li>
            ))}
          </ul>
        ) : null}
      </Panel>
      <Panel
        title="2. Importeren"
        description="Bestaande accounts worden bijgewerkt op klantnaam, weekupdates op Meta-account + week. Niets wordt dubbel aangemaakt; eigen notities blijven staan."
      >
        <Button
          disabled={busy || parsed.length === 0}
          onClick={() => void start()}
        >
          {busy
            ? 'Bezig met importeren…'
            : `Importeer ${accounts.length} accounts en ${weekupdates.length} weekupdates`}
        </Button>
        {error === null ? null : (
          <p className="mt-3 text-sm text-destructive">{error}</p>
        )}
        {result === null ? null : (
          <div className="mt-4 space-y-2 text-sm">
            <p>
              Accounts: {result.accounts.created} nieuw,{' '}
              {result.accounts.updated} bijgewerkt.
            </p>
            <p>
              Weekupdates: {result.weekupdates.created} nieuw,{' '}
              {result.weekupdates.updated} bijgewerkt.
            </p>
            {result.weekupdates.unlinked.length === 0 ? null : (
              <p className="text-muted-foreground">
                Niet gekoppeld aan een account:{' '}
                {result.weekupdates.unlinked.join(', ')}
              </p>
            )}
            {result.problems.length === 0 ? null : (
              <div>
                <p className="font-medium">
                  Overgeslagen ({result.problems.length}):
                </p>
                <ul className="list-disc pl-5 text-muted-foreground">
                  {result.problems.slice(0, 50).map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Panel>
    </div>
  )
}
