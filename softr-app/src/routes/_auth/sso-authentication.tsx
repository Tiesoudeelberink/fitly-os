import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { CircleAlert, TimerOff } from 'lucide-react'
import {
  definePage,
  guardRoute,
  pageHead,
  ssoSignInHref,
  toReturnPath,
} from '@softr/sdk'
import type { SsoError } from '@softr/sdk'
import { SecondFactorStep, StatusCard } from '#/components/auth.tsx'
import { Button } from '#/components/ui/button.tsx'

const pageSettings = definePage({
  visibility: { userGroupTypes: ['NON_LOGGED_IN_USERS', 'LOGGED_IN_USERS'] },
  title: 'Sign in',
})

// Single sign-on comes back here when it needs an authenticator code, or when it failed.
// It shows even when single sign-on is off, to explain the `not-enabled` error.
export const Route = createFileRoute('/_auth/sso-authentication')({
  validateSearch: z.object({
    authenticator: z
      .enum(['verify', 'setup', 'setupOptional'])
      .optional()
      .catch(undefined),
    error: z
      .enum([
        'host',
        'idp',
        'not-enabled',
        'sign-up-disabled',
        'restricted',
        'expired',
        'failed',
      ])
      .optional()
      .catch('failed'),
    // Same key as `auth.routes.login.redirectParam` in softr.json. Change both together.
    redirect: z.string().optional(),
  }),
  beforeLoad: guardRoute(pageSettings),
  loaderDeps: ({ search }) => search,
  loader: ({ deps, location }) => {
    if (deps.authenticator) {
      return { name: 'secondFactor' as const, opensOn: deps.authenticator }
    }
    if (deps.error) {
      return { name: 'error' as const, error: deps.error }
    }
    throw redirect(toReturnPath(location))
  },
  head: pageHead(pageSettings),
  component: SsoAuthentication,
})

const MESSAGES: Record<SsoError, { title: string; description: string }> = {
  host: {
    title: 'Single sign-on works on the published app',
    description: 'Open the published app to sign in with single sign-on',
  },
  idp: {
    title: 'Single sign-on did not finish',
    description: 'Your identity provider did not sign you in',
  },
  'not-enabled': {
    title: 'Single sign-on is not available',
    description: 'Ask the app owner to finish setting it up',
  },
  'sign-up-disabled': {
    title: 'You do not have an account yet',
    description: 'Ask the app owner to invite you',
  },
  restricted: {
    title: 'You cannot sign in right now',
    description: 'Ask the app owner to give you access',
  },
  expired: {
    title: 'This sign-in has expired',
    description: 'It took too long, or another tab started a new one',
  },
  failed: {
    title: 'Sign in failed',
    description: 'Something went wrong. Try again',
  },
}

// The other errors need the app owner, so a retry only sends the visitor round the provider and back.
const RETRYABLE = new Set<SsoError>(['idp', 'expired', 'failed'])

function SsoAuthentication() {
  const step = Route.useLoaderData()
  const search = Route.useSearch()

  switch (step.name) {
    case 'secondFactor':
      return <SecondFactorStep opensOn={step.opensOn} />
    case 'error': {
      const message = MESSAGES[step.error]
      return (
        <StatusCard
          icon={step.error === 'expired' ? <TimerOff /> : <CircleAlert />}
          title={message.title}
          description={message.description}
        >
          <div className="flex w-full flex-col gap-2">
            {RETRYABLE.has(step.error) ? (
              <Button
                nativeButton={false}
                render={
                  <a href={ssoSignInHref(toReturnPath({ search }).href)} />
                }
              >
                Try again
              </Button>
            ) : null}
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <Link
                  to="/login"
                  search={{ signedOut: true, redirect: search.redirect }}
                />
              }
            >
              Go to sign in
            </Button>
          </div>
        </StatusCard>
      )
    }
  }
}
