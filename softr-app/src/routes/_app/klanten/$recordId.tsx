import {
  Link,
  createFileRoute,
  notFound,
  useNavigate,
  useRouter,
} from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  definePage,
  guardRoute,
  pageHead,
  DefaultErrorOverlay,
  defineVisibility,
  isAuthorized,
  isForbiddenError,
} from '@softr/sdk'
import { KlantenDetail } from '#/components/KlantenDetail.tsx'
import { BackLink } from '#/components/kit/back-link.tsx'
import { EmptyState } from '#/components/kit/empty-state.tsx'
import { RecordSkeleton } from '#/components/kit/skeletons.tsx'
import {
  loadKlantResultaten,
  loadOptions,
  loadRecord,
} from '#/server/klanten.ts'
import { Button } from '#/components/ui/button.tsx'

/**
 * The back link is a typed <Link>, checked against the generated route tree: a list route that is not
 * in the app yet is a type error, not a dead link.
 */

const LIST_ROUTE = '/klanten'

const pageSettings = definePage({
  visibility: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
  title: 'Klant',
})
// Who may write: the groups each write is declared for, so the page hides what the server would refuse.
const canEditRule = defineVisibility({
  userGroupTypes: ['LOGGED_IN_USERS'],
  customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
})
const canDeleteRule = defineVisibility({
  userGroupTypes: ['LOGGED_IN_USERS'],
  customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
})

/** The record with the klant's figures per Periode, read through the Resultaten module. */
const loadItem = createServerFn()
  .validator(z.object({ recordId: z.string() }))
  .handler(async ({ data }) => {
    const record = await loadRecord({ data: { recordId: data.recordId } })
    if (record === null) return null
    const resultaten = await loadKlantResultaten({
      data: { recordId: data.recordId },
    })
    return { ...record, resultaten }
  })

export const Route = createFileRoute('/_app/klanten/$recordId')({
  beforeLoad: guardRoute(pageSettings, { forbidden: '/' }),
  head: pageHead(pageSettings),
  loader: async ({ params, context }) => {
    const [record, options] = await Promise.all([
      loadItem({ data: { recordId: params.recordId } }),
      loadOptions(),
    ])
    if (record === null) throw notFound()
    return {
      ...record,
      options,
      canEdit: isAuthorized(canEditRule, context),
      canDelete: isAuthorized(canDeleteRule, context),
    }
  },
  pendingComponent: () => <RecordSkeleton />,
  notFoundComponent: NotFoundCard,
  errorComponent: ({ error, reset }: { error: unknown; reset: () => void }) =>
    isForbiddenError(error) ? (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <p className="text-sm text-muted-foreground">
          Je hebt geen toegang tot deze pagina.
        </p>
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link to="/" />}
        >
          Naar home
        </Button>
      </div>
    ) : (
      <DefaultErrorOverlay error={error} reset={reset} />
    ),
  component: RecordDetailPage,
})

function NotFoundCard() {
  return (
    <EmptyState
      title="Deze klant is er niet"
      description="De klant is mogelijk verwijderd, of je mag hem niet zien."
    >
      <Button
        variant="outline"
        size="sm"
        nativeButton={false}
        render={<Link to={LIST_ROUTE} />}
      >
        Terug naar klanten
      </Button>
    </EmptyState>
  )
}

function RecordDetailPage() {
  const record = Route.useLoaderData()
  const router = useRouter()
  const navigate = useNavigate()

  return (
    <KlantenDetail
      record={record}
      resultaten={record.resultaten}
      toolbar={
        <div className="mr-auto">
          <BackLink to={LIST_ROUTE}>Klanten</BackLink>
        </div>
      }
      canEdit={record.canEdit}
      canDelete={record.canDelete}
      onChanged={() => router.invalidate()}
      onDeleted={() => navigate({ to: LIST_ROUTE })}
    />
  )
}
