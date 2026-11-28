import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { definePage, guardRoute, pageHead, toReturnPath } from '@softr/sdk'
import { auth } from '@softr/sdk/server'
import {
  LinkExpiredCard,
  SecondFactorNotInPlanCard,
  SecondFactorStep,
  UserLimitCard,
} from '#/components/auth.tsx'

const pageSettings = definePage({
  visibility: { userGroupTypes: ['NON_LOGGED_IN_USERS', 'LOGGED_IN_USERS'] },
  title: 'Sign in',
})

const signInWithMagicLink = createServerFn({ method: 'POST' })
  .validator(z.object({ token: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.signInWithMagicLink(data)
    if (!result.success) {
      return result.error.code === 'userLimitReached'
        ? { name: 'userLimitReached' as const }
        : result.error.code === 'secondFactorNotEnabled'
          ? { name: 'secondFactorNotEnabled' as const }
          : { name: 'expired' as const }
    }
    return result.data.status === 'signedIn'
      ? { name: 'signedIn' as const }
      : { name: 'secondFactor' as const, opensOn: result.data.step }
  })

export const Route = createFileRoute('/_auth/magic-authentication')({
  validateSearch: z.object({ 'magic-token': z.string().catch('') }),
  beforeLoad: guardRoute(pageSettings),
  loaderDeps: ({ search }) => ({ token: search['magic-token'] }),
  loader: async ({ parentMatchPromise, deps, location }) => {
    const { loaderData: options } = await parentMatchPromise
    if (!options?.magicLink) throw notFound()
    const step = await signInWithMagicLink({ data: deps })
    if (step.name === 'signedIn') {
      throw redirect(toReturnPath(location))
    }
    return step
  },
  head: pageHead(pageSettings),
  component: MagicAuthentication,
})

function MagicAuthentication() {
  const step = Route.useLoaderData()

  switch (step.name) {
    case 'expired':
      return (
        <LinkExpiredCard
          title="This sign-in link has expired"
          action={{ label: 'Go to sign in', to: '/login' }}
        />
      )
    case 'userLimitReached':
      return <UserLimitCard />
    case 'secondFactorNotEnabled':
      return <SecondFactorNotInPlanCard />
    case 'secondFactor':
      return <SecondFactorStep opensOn={step.opensOn} />
  }
}
