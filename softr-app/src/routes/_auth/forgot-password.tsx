import { useActionState, useState } from 'react'
import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { auth } from '@softr/sdk/server'
import { AuthCard, EmailLine, StatusCard } from '#/components/auth.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import { Spinner } from '#/components/ui/spinner.tsx'
import { MailCheck } from 'lucide-react'

const pageSettings = definePage({
  visibility: { userGroupTypes: ['NON_LOGGED_IN_USERS', 'LOGGED_IN_USERS'] },
  title: 'Forgot password',
})

export const Route = createFileRoute('/_auth/forgot-password')({
  validateSearch: z.object({ email: z.string().optional() }),
  beforeLoad: guardRoute(pageSettings),
  loader: async ({ parentMatchPromise }) => {
    const { loaderData: options } = await parentMatchPromise
    if (!options?.password) throw notFound()
  },
  head: pageHead(pageSettings),
  component: ForgotPassword,
})

const requestPasswordReset = createServerFn({ method: 'POST' })
  .validator(z.object({ email: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.requestPasswordReset(data)
    if (!result.success) {
      switch (result.error.code) {
        case 'tooManyAttempts':
          return {
            message: 'Too many attempts. Try again in a few minutes.',
          }
        default:
          return { message: 'Could not send the link. Try again.' }
      }
    }

    return { message: null }
  })

type Step = { name: 'email' } | { name: 'sent'; email: string }

function ForgotPassword() {
  const [step, setStep] = useState<Step>({ name: 'email' })

  switch (step.name) {
    case 'email':
      return <EmailStep onSent={(email) => setStep({ name: 'sent', email })} />
    case 'sent':
      return <SentStep email={step.email} />
  }
}

function EmailStep({ onSent }: { onSent: (email: string) => void }) {
  const { email } = Route.useSearch()
  const submit = useServerFn(requestPasswordReset)
  const [error, action, pending] = useActionState<
    { email: string; message: string } | null,
    FormData
  >(async (_previous, fields) => {
    const typed = String(fields.get('email'))
    const answer = await submit({ data: { email: typed } })
    if (answer.message !== null)
      return { email: typed, message: answer.message }
    onSent(typed)
    return null
  }, null)

  return (
    <AuthCard
      title="Forgot your password?"
      description="We will email you a link to reset it"
    >
      <form action={action}>
        <FieldGroup>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={error?.email ?? email}
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={error ? true : undefined}
              required
            />
            <FieldError>{error?.message}</FieldError>
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Send reset link
          </Button>
          <FieldDescription className="text-center">
            Remembered it?{' '}
            <Link to="/login" search={true}>
              Sign in
            </Link>
          </FieldDescription>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

function SentStep({ email }: { email: string }) {
  return (
    <StatusCard
      icon={<MailCheck />}
      title="Check your email"
      description="If an account exists, we sent it a reset link"
    >
      <EmailLine email={email} />
      <Button
        variant="ghost"
        className="w-full"
        nativeButton={false}
        render={<Link to="/login" search={true} />}
      >
        Back to sign in
      </Button>
    </StatusCard>
  )
}
