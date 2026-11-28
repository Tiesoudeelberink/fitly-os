import { useActionState, useState } from 'react'
import {
  Link,
  createFileRoute,
  notFound,
  useNavigate,
} from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { definePage, guardRoute, pageHead, useAuthSettings } from '@softr/sdk'
import { auth } from '@softr/sdk/server'
import {
  AuthCard,
  CodeField,
  EmailLine,
  GoogleButton,
  PasswordChecklist,
  SecondFactorStep,
  strongPasswordRules,
  useGoToReturnPath,
  notInPlanMessage,
  secondFactorNotInPlanMessage,
  userLimitMessage,
} from '#/components/auth.tsx'
import type { OpensOn } from '#/components/auth.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import { Spinner } from '#/components/ui/spinner.tsx'

const pageSettings = definePage({
  visibility: { userGroupTypes: ['NON_LOGGED_IN_USERS'] },
  title: 'Sign up',
})

export const Route = createFileRoute('/_auth/sign-up')({
  validateSearch: z.object({
    prefill_email: z.string().optional(),
    step: z.literal('code').optional().catch(undefined),
    name: z.string().optional(),
    email: z.string().optional(),
    // Same key as `auth.routes.login.redirectParam` in softr.json. Change both together.
    redirect: z.string().optional(),
  }),
  beforeLoad: guardRoute(pageSettings),
  loader: async ({ parentMatchPromise }) => {
    const { loaderData: options } = await parentMatchPromise
    if (!options?.signUp) throw notFound()
  },
  head: pageHead(pageSettings),
  component: SignUp,
})

const Draft = z.object({ name: z.string(), email: z.string() })
type Draft = z.infer<typeof Draft>

const startSignUp = createServerFn({ method: 'POST' })
  .validator(Draft)
  .handler(async ({ data }) => {
    const result = await auth.signUp(data)
    if (!result.success) {
      switch (result.error.code) {
        case 'emailTaken':
          return { message: 'Email already exists.' }
        case 'emailDomainNotAllowed':
          return {
            message:
              "You don't have the required email domain to join this application.",
          }
        case 'invalidDetails':
          return { message: 'Invalid email address.' }
        case 'tooManyAttempts':
          return {
            message: 'Too many attempts. Try again in a few minutes.',
          }
        case 'notEnabled':
          return { message: notInPlanMessage }
        case 'secondFactorNotEnabled':
          return { message: secondFactorNotInPlanMessage }
        case 'userLimitReached':
          return { message: userLimitMessage }
        default:
          return { message: 'Sign up failed. Try again.' }
      }
    }

    return { message: null }
  })

const finishSignUp = createServerFn({ method: 'POST' })
  .validator(
    Draft.extend({ code: z.string(), password: z.string().optional() }),
  )
  .handler(async ({ data }) => {
    const result = await auth.confirmSignUp(data)
    if (!result.success) {
      switch (result.error.code) {
        case 'emailTaken':
          return { message: 'Email already exists.' }
        case 'invalidCode':
          return {
            message: "That code didn't work. Try again.",
            invalidCode: true,
          }
        case 'invalidDetails':
          // Here the SDK returns invalidDetails only for a rejected password.
          // Softr's message says which rule failed, so it is safe to show.
          return { message: result.error.message }
        case 'tooManyAttempts':
          return {
            message: 'Too many attempts. Try again in a few minutes.',
          }
        case 'notEnabled':
          return { message: notInPlanMessage }
        case 'secondFactorNotEnabled':
          return { message: secondFactorNotInPlanMessage }
        case 'userLimitReached':
          return { message: userLimitMessage }
        default:
          return { message: 'Sign up failed. Try again.' }
      }
    }

    return { message: null, outcome: result.data }
  })

type Step =
  | { name: 'details'; draft?: Draft }
  | { name: 'code'; draft: Draft; error?: string }
  | { name: 'password'; draft: Draft; code: string }
  | { name: 'secondFactor'; opensOn: OpensOn }

function SignUp() {
  const options = useAuthSettings()
  const navigate = useNavigate()
  const search = Route.useSearch()
  // Phones reload the page while the visitor reads the code in another app, so the
  // URL holds every step up to the code. A reload after it lands back on the code step.
  const [memoryStep, setMemoryStep] = useState<
    | { name: 'code'; error: string }
    | { name: 'password'; code: string }
    | { name: 'secondFactor'; opensOn: OpensOn }
    | null
  >(null)
  const draft =
    search.name !== undefined && search.email !== undefined
      ? { name: search.name, email: search.email }
      : undefined
  const step: Step =
    memoryStep?.name === 'secondFactor'
      ? memoryStep
      : search.step === 'code' && draft
        ? memoryStep?.name === 'password'
          ? { name: 'password', draft, code: memoryStep.code }
          : { name: 'code', draft, error: memoryStep?.error }
        : { name: 'details', draft }
  const goTo = (name: 'details' | 'code', next: Draft) => {
    setMemoryStep(null)
    navigate({
      to: '/sign-up',
      search: (previous) => ({
        ...previous,
        step: name === 'code' ? 'code' : undefined,
        ...next,
      }),
    })
  }
  const onSignedIn = useGoToReturnPath()
  const onSecondFactor = (opensOn: OpensOn) =>
    setMemoryStep({ name: 'secondFactor', opensOn })

  switch (step.name) {
    case 'details':
      return (
        <DetailsStep
          draft={step.draft}
          onSent={(sent) => goTo('code', sent)}
          onSignedIn={onSignedIn}
          onSecondFactor={onSecondFactor}
        />
      )
    case 'code':
      return options.password ? (
        <CodeStep
          draft={step.draft}
          error={step.error}
          onChangeEmail={() => goTo('details', step.draft)}
          onCode={(code) => setMemoryStep({ name: 'password', code })}
        />
      ) : (
        <CodeStep
          draft={step.draft}
          error={step.error}
          onChangeEmail={() => goTo('details', step.draft)}
          onSignedIn={onSignedIn}
          onSecondFactor={onSecondFactor}
        />
      )
    case 'password':
      return (
        <CreatePasswordStep
          draft={step.draft}
          code={step.code}
          strong={options.strongPasswords}
          onChangeEmail={() => goTo('details', step.draft)}
          onInvalidCode={(error) => setMemoryStep({ name: 'code', error })}
          onSignedIn={onSignedIn}
          onSecondFactor={onSecondFactor}
        />
      )
    case 'secondFactor':
      return <SecondFactorStep opensOn={step.opensOn} />
  }
}

function DetailsStep({
  draft: entered,
  onSent,
  onSignedIn,
  onSecondFactor,
}: {
  draft: Draft | undefined
  onSent: (draft: Draft) => void
  onSignedIn: () => Promise<never>
  onSecondFactor: (opensOn: OpensOn) => void
}) {
  const options = useAuthSettings()
  const { prefill_email } = Route.useSearch()
  const submit = useServerFn(startSignUp)
  const email = options.password || options.emailCode
  const [error, action, pending] = useActionState<
    (Draft & { message: string }) | null,
    FormData
  >(async (_previous, fields) => {
    const draft = {
      name: String(fields.get('name')),
      email: String(fields.get('email')),
    }
    const answer = await submit({ data: draft })
    if (answer.message !== null) return { ...draft, message: answer.message }
    onSent(draft)
    return null
  }, null)

  return (
    <AuthCard
      title="Create an account"
      description="Enter your name and email to get started"
    >
      <FieldGroup>
        {options.google ? (
          <GoogleButton
            clientId={options.google.clientId}
            onSignedIn={onSignedIn}
            onSecondFactor={onSecondFactor}
          />
        ) : null}
        {options.google && email ? (
          <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
            Or continue with email
          </FieldSeparator>
        ) : null}
        {email ? (
          <form action={action}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="name">Name</FieldLabel>
                <Input
                  id="name"
                  name="name"
                  defaultValue={error?.name ?? entered?.name}
                  placeholder="Jane Doe"
                  autoComplete="name"
                  required
                />
              </Field>
              <Field data-invalid={error ? true : undefined}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  defaultValue={error?.email ?? entered?.email ?? prefill_email}
                  placeholder="you@example.com"
                  autoComplete="email"
                  aria-invalid={error ? true : undefined}
                  required
                />
                <FieldError>{error?.message}</FieldError>
              </Field>
              <Button type="submit" disabled={pending}>
                {pending ? <Spinner data-icon="inline-start" /> : null}
                Continue
              </Button>
            </FieldGroup>
          </form>
        ) : null}
        <FieldDescription className="text-center">
          Already have an account?{' '}
          <Link to="/login" search={true}>
            Sign in
          </Link>
        </FieldDescription>
      </FieldGroup>
    </AuthCard>
  )
}

function CodeStep(
  props: {
    draft: Draft
    error: string | undefined
    onChangeEmail: () => void
  } & (
    | { onCode: (code: string) => void }
    | {
        onSignedIn: () => Promise<never>
        onSecondFactor: (opensOn: OpensOn) => void
      }
  ),
) {
  const resend = useServerFn(startSignUp)
  const submit = useServerFn(finishSignUp)
  const [error, action, pending] = useActionState<string | null, FormData>(
    async (_previous, fields) => {
      const code = String(fields.get('code'))
      if ('onCode' in props) {
        props.onCode(code)
        return null
      }
      const answer = await submit({ data: { ...props.draft, code } })
      if (answer.message !== null) return answer.message
      if (answer.outcome.status === 'authenticatorRequired') {
        props.onSecondFactor(answer.outcome.step)
      } else {
        await props.onSignedIn()
      }
      return null
    },
    null,
  )

  return (
    <AuthCard
      title="Check your email"
      description="Enter the code we sent to your email"
    >
      <form action={action}>
        <FieldGroup>
          <EmailLine email={props.draft.email} onChange={props.onChangeEmail} />
          <CodeField
            error={error ?? props.error}
            onResend={() => resend({ data: props.draft })}
          />
          <Button type="submit" disabled={pending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Continue
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

function CreatePasswordStep({
  draft,
  code,
  strong,
  onChangeEmail,
  onInvalidCode,
  onSignedIn,
  onSecondFactor,
}: {
  draft: Draft
  code: string
  strong: boolean
  onChangeEmail: () => void
  onInvalidCode: (error: string) => void
  onSignedIn: () => Promise<never>
  onSecondFactor: (opensOn: OpensOn) => void
}) {
  const submit = useServerFn(finishSignUp)
  const [password, setPassword] = useState('')
  const [error, action, pending] = useActionState<string | null, FormData>(
    async (_previous, fields) => {
      if (fields.get('repeatPassword') !== password) {
        return "Passwords don't match."
      }
      const answer = await submit({ data: { ...draft, code, password } })
      if (answer.invalidCode) {
        onInvalidCode(answer.message)
        return null
      }
      if (answer.message !== null) return answer.message
      if (answer.outcome.status === 'authenticatorRequired') {
        onSecondFactor(answer.outcome.step)
      } else {
        await onSignedIn()
      }
      return null
    },
    null,
  )

  return (
    <AuthCard title="Create a password" description="You will use it to sign in">
      <form action={action}>
        <FieldGroup>
          <EmailLine email={draft.email} onChange={onChangeEmail} />
          <Field>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              autoFocus
              minLength={8}
              required
            />
            {strong ? <PasswordChecklist password={password} /> : null}
          </Field>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="repeatPassword">Repeat password</FieldLabel>
            <Input
              id="repeatPassword"
              name="repeatPassword"
              type="password"
              autoComplete="new-password"
              aria-invalid={error ? true : undefined}
              required
            />
            <FieldError>{error}</FieldError>
          </Field>
          <Button
            type="submit"
            disabled={
              pending ||
              (strong &&
                !strongPasswordRules.every((rule) => rule.test(password)))
            }
          >
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Sign up
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}
