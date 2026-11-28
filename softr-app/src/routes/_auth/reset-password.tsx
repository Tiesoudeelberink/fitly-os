import { useState } from 'react'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { z } from 'zod'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import {
  LinkExpiredCard,
  UserLimitCard,
  SecondFactorStep,
  SetPasswordStep,
  checkPasswordLink,
  useGoToReturnPath,
} from '#/components/auth.tsx'
import type { OpensOn } from '#/components/auth.tsx'

const pageSettings = definePage({
  visibility: { userGroupTypes: ['NON_LOGGED_IN_USERS', 'LOGGED_IN_USERS'] },
  title: 'Reset password',
})

export const Route = createFileRoute('/_auth/reset-password')({
  validateSearch: z.object({ token: z.string().catch('') }),
  beforeLoad: guardRoute(pageSettings),
  loaderDeps: ({ search }) => ({ token: search.token }),
  loader: async ({ parentMatchPromise, deps }) => {
    const { loaderData: options } = await parentMatchPromise
    if (!options?.password) throw notFound()
    return checkPasswordLink({ data: deps })
  },
  head: pageHead(pageSettings),
  component: ResetPassword,
})

type Step =
  | { name: 'expired' }
  | { name: 'userLimitReached' }
  | { name: 'password'; email: string }
  | { name: 'secondFactor'; opensOn: OpensOn }

function ResetPassword() {
  const { token } = Route.useSearch()
  const onSignedIn = useGoToReturnPath()
  const [step, setStep] = useState<Step>(Route.useLoaderData())

  switch (step.name) {
    case 'expired':
      return (
        <LinkExpiredCard
          title="This reset link has expired"
          action={{ label: 'Send a new link', to: '/forgot-password' }}
        />
      )
    case 'password':
      return (
        <SetPasswordStep
          title="Set a new password"
          token={token}
          email={step.email}
          onExpired={() => setStep({ name: 'expired' })}
          onSignedIn={onSignedIn}
          onSecondFactor={(opensOn) =>
            setStep({ name: 'secondFactor', opensOn })
          }
        />
      )
    case 'userLimitReached':
      return <UserLimitCard />
    case 'secondFactor':
      return <SecondFactorStep opensOn={step.opensOn} />
  }
}
