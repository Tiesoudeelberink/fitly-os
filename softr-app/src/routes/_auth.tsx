import { Link, Outlet, createFileRoute } from '@tanstack/react-router'
import { Compass } from 'lucide-react'
import {
  AuthSettingsProvider,
  definePage,
  getAuthSettings,
  guardRoute,
  pageHead,
} from '@softr/sdk'
import { APP_HOME } from '#/lib/app.ts'
import { AuthShell } from '#/components/AuthShell.tsx'
import { Button } from '#/components/ui/button.tsx'
import { StatusCard } from '#/components/auth.tsx'

const pageSettings = definePage({
  visibility: { userGroupTypes: ['NON_LOGGED_IN_USERS', 'LOGGED_IN_USERS'] },
})

export const Route = createFileRoute('/_auth')({
  beforeLoad: guardRoute(pageSettings),
  head: pageHead(pageSettings),
  loader: () => getAuthSettings(),
  staleTime: 60_000,
  component: AuthLayout,
  notFoundComponent: AuthNotFound,
})

function AuthLayout() {
  const authSettings = Route.useLoaderData()
  return (
    <AuthShell>
      <AuthSettingsProvider value={authSettings}>
        <Outlet />
      </AuthSettingsProvider>
    </AuthShell>
  )
}

function AuthNotFound() {
  return (
    <AuthShell>
      <StatusCard
        icon={<Compass />}
        title="Page not found"
        description="This page may have moved or never existed"
      >
        <Button
          className="w-full"
          nativeButton={false}
          render={<Link to={APP_HOME} />}
        >
          Go to home page
        </Button>
      </StatusCard>
    </AuthShell>
  )
}
