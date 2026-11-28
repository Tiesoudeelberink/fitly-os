import { useActionState, useEffect, useRef, useState } from 'react'
import {
  Link,
  createFileRoute,
  notFound,
  useLocation,
  useNavigate,
} from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  definePage,
  guardRoute,
  pageHead,
  ssoSignInHref,
  toReturnPath,
  useAuthSettings,
} from '@softr/sdk'
import { auth } from '@softr/sdk/server'
import {
  AuthCard,
  CodeField,
  EmailLine,
  GoogleButton,
  SecondFactorStep,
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
  title: 'Inloggen',
})

export const Route = createFileRoute('/_auth/login')({
  validateSearch: z.object({
    prefill_email: z.string().optional(),
    step: z.enum(['password', 'code', 'emailCode']).optional().catch(undefined),
    email: z.string().optional(),
    // Same key as `auth.routes.login.redirectParam` in softr.json. Change both together.
    redirect: z.string().optional(),
    // Set by sign-out. A login page that sends visitors straight to single sign-on skips it then.
    signedOut: z.boolean().optional().catch(undefined),
  }),
  beforeLoad: guardRoute(pageSettings),
  loader: async ({ parentMatchPromise }) => {
    const { loaderData: options } = await parentMatchPromise
    if (!(
      options?.password ||
      options?.emailCode ||
      options?.google ||
      options?.sso
    )) {
      throw notFound()
    }
  },
  head: pageHead(pageSettings),
  component: Login,
})

const signIn = createServerFn({ method: 'POST' })
  .validator(z.object({ email: z.string(), password: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.signIn(data)
    if (!result.success) {
      switch (result.error.code) {
        case 'invalidCredentials':
          return { message: 'Onjuist wachtwoord.' }
        case 'tooManyAttempts':
          return {
            message:
              'Te veel pogingen. Probeer het over een paar minuten opnieuw.',
          }
        case 'notEnabled':
          return { message: notInPlanMessage }
        case 'secondFactorNotEnabled':
          return { message: secondFactorNotInPlanMessage }
        case 'userLimitReached':
          return { message: userLimitMessage }
        default:
          return { message: 'Inloggen mislukt. Probeer het opnieuw.' }
      }
    }

    return { message: null, outcome: result.data }
  })

const findSignInStep = createServerFn({ method: 'POST' })
  .validator(z.object({ email: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.signInMethod(data)
    if (!result.success) {
      switch (result.error.code) {
        case 'invalidDetails':
          return { message: 'Ongeldig e-mailadres.' }
        case 'tooManyAttempts':
          return {
            message:
              'Te veel pogingen. Probeer het over een paar minuten opnieuw.',
          }
        default:
          return {
            message:
              'Dit e-mailadres kon niet worden gecontroleerd. Probeer het opnieuw.',
          }
      }
    }

    const { account, methods, passwordSet } = result.data
    if (account === 'none') {
      return {
        message:
          'Er is geen account met dit e-mailadres. Vraag een manager om toegang.',
      }
    }
    if (account === 'deactivated') {
      return {
        message:
          'Dit account is gedeactiveerd. Neem contact op met een manager.',
      }
    }
    switch (methods[0]) {
      case 'password':
        // An unset password is last in methods, so it is first only when nothing else works.
        return passwordSet
          ? { message: null, step: 'password' as const }
          : { message: 'This account has no password yet.', setPassword: true }
      case 'emailCode':
        return { message: null, step: 'code' as const }
      case 'google':
        return {
          message: 'This account logs in with Google. Use the button above.',
        }
      case 'sso':
        return {
          message: 'This account logs in with SSO. Use the button above.',
        }
      default:
        return {
          message: 'This account cannot sign in here. Contact the app owner.',
        }
    }
  })

const sendSignInCode = createServerFn({ method: 'POST' })
  .validator(z.object({ email: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.sendSignInCode(data)
    if (!result.success) {
      switch (result.error.code) {
        case 'invalidDetails':
          return { message: 'Ongeldig e-mailadres.' }
        case 'noAccount':
          return {
            message:
              'Er is geen account met dit e-mailadres. Vraag een manager om toegang.',
          }
        case 'accountDeactivated':
          return {
            message:
              'Dit account is gedeactiveerd. Neem contact op met een manager.',
          }
        case 'tooManyAttempts':
          return {
            message:
              'Te veel pogingen. Probeer het over een paar minuten opnieuw.',
          }
        case 'notEnabled':
          return { message: notInPlanMessage }
        default:
          return {
            message: 'De code kon niet worden verstuurd. Probeer het opnieuw.',
          }
      }
    }

    return { message: null }
  })

const signInWithCode = createServerFn({ method: 'POST' })
  .validator(z.object({ email: z.string(), code: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.signInWithCode(data)
    if (!result.success) {
      switch (result.error.code) {
        case 'invalidCode':
          return { message: 'Deze code klopt niet. Probeer het opnieuw.' }
        case 'tooManyAttempts':
          return {
            message:
              'Te veel pogingen. Probeer het over een paar minuten opnieuw.',
          }
        case 'notEnabled':
          return { message: notInPlanMessage }
        case 'secondFactorNotEnabled':
          return { message: secondFactorNotInPlanMessage }
        case 'userLimitReached':
          return { message: userLimitMessage }
        default:
          return { message: 'Inloggen mislukt. Probeer het opnieuw.' }
      }
    }

    return { message: null, outcome: result.data }
  })

const verifyEmailCode = createServerFn({ method: 'POST' })
  .validator(z.object({ code: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.verifyEmailCode(data)
    if (!result.success) {
      switch (result.error.code) {
        // Also what an expired sign-in answers, so point at starting over too.
        case 'invalidCode':
          return {
            message: "That code didn't work. Try again, or sign in again.",
          }
        case 'tooManyAttempts':
          return {
            message:
              'Te veel pogingen. Probeer het over een paar minuten opnieuw.',
          }
        case 'notEnabled':
          return { message: notInPlanMessage }
        case 'secondFactorNotEnabled':
          return { message: secondFactorNotInPlanMessage }
        case 'userLimitReached':
          return { message: userLimitMessage }
        default:
          return { message: 'Could not check that code. Try again.' }
      }
    }

    return { message: null, outcome: result.data }
  })

const resendEmailCode = createServerFn({ method: 'POST' }).handler(async () => {
  const result = await auth.resendEmailCode()
  if (!result.success) {
    switch (result.error.code) {
      case 'notEnabled':
        return { message: notInPlanMessage }
      case 'secondFactorNotEnabled':
        return { message: secondFactorNotInPlanMessage }
      case 'notAuthenticated':
        return { message: 'This code has expired. Sign in again.' }
      case 'tooManyAttempts':
        return {
          message:
            'Te veel pogingen. Probeer het over een paar minuten opnieuw.',
        }
      default:
        return {
          message: 'De code kon niet worden verstuurd. Probeer het opnieuw.',
        }
    }
  }

  return { message: null }
})

type Step =
  | { name: 'email'; email?: string }
  | { name: 'password'; email: string }
  | { name: 'code'; email: string }
  | { name: 'emailCode'; email: string }
  | { name: 'secondFactor'; opensOn: OpensOn }

function Login() {
  const options = useAuthSettings()
  const navigate = useNavigate()
  const search = Route.useSearch()
  const [opensOn, setOpensOn] = useState<OpensOn | null>(null)
  // Phones reload the page while the visitor reads the code in another app.
  // Only a code asked for in this page load is sent, so a reload keeps the emailed one valid.
  const [codeAsked, setCodeAsked] = useState(false)
  const step: Step = opensOn
    ? { name: 'secondFactor', opensOn }
    : search.step && search.email
      ? { name: search.step, email: search.email }
      : { name: 'email', email: search.email }
  const goTo = (
    name: 'email' | 'password' | 'code' | 'emailCode',
    email: string,
  ) =>
    navigate({
      to: '/login',
      search: (previous) => ({
        ...previous,
        step: name === 'email' ? undefined : name,
        email,
      }),
    })
  const askForCode = (email: string) => {
    setCodeAsked(true)
    goTo('code', email)
  }
  const onSignedIn = useGoToReturnPath()

  switch (step.name) {
    case 'email':
      return (
        <EmailStep
          email={step.email}
          onContinue={(email, next) => goTo(next, email)}
          onSignedIn={onSignedIn}
          onSecondFactor={setOpensOn}
        />
      )
    case 'password':
      return (
        <PasswordStep
          email={step.email}
          onChangeEmail={() => goTo('email', step.email)}
          onUseCode={
            options.emailCode ? () => askForCode(step.email) : undefined
          }
          onEmailCode={() => goTo('emailCode', step.email)}
          onSignedIn={onSignedIn}
          onSecondFactor={setOpensOn}
        />
      )
    case 'emailCode':
      return (
        <EmailCodeStep
          email={step.email}
          onChangeEmail={() => goTo('email', step.email)}
          onStartOver={() => goTo('password', step.email)}
          onSignedIn={onSignedIn}
          onSecondFactor={setOpensOn}
        />
      )
    case 'code':
      return (
        <CodeStep
          email={step.email}
          sendOnOpen={codeAsked}
          onChangeEmail={() => goTo('email', step.email)}
          onUsePassword={
            options.password ? () => goTo('password', step.email) : undefined
          }
          onSignedIn={onSignedIn}
          onSecondFactor={setOpensOn}
        />
      )
    case 'secondFactor':
      return <SecondFactorStep opensOn={step.opensOn} />
  }
}

function EmailStep({
  email: typed,
  onContinue,
  onSignedIn,
  onSecondFactor,
}: {
  email: string | undefined
  onContinue: (email: string, next: 'password' | 'code') => void
  onSignedIn: () => Promise<never>
  onSecondFactor: (opensOn: OpensOn) => void
}) {
  const options = useAuthSettings()
  const location = useLocation()
  const { prefill_email } = Route.useSearch()
  const email = options.password || options.emailCode
  const find = useServerFn(findSignInStep)
  const send = useServerFn(sendSignInCode)
  const [error, action, pending] = useActionState<
    { email: string; message: string; setPassword?: boolean } | null,
    FormData
  >(async (_previous, fields) => {
    const typedEmail = String(fields.get('email'))
    const answer = await find({ data: { email: typedEmail } })
    // The form resets after each submit, so the error carries what was typed.
    if (answer.message !== null) return { ...answer, email: typedEmail }
    // The code inputs open only once the code is on its way, so a failed send stays on this step.
    if (answer.step === 'code') {
      const sent = await send({ data: { email: typedEmail } })
      if (sent.message !== null) {
        return { email: typedEmail, message: sent.message }
      }
    }
    onContinue(typedEmail, answer.step)
    return null
  }, null)

  return (
    <AuthCard title="Welkom terug" description="Log in op FITLY OS">
      <FieldGroup>
        {options.sso ? (
          <Field>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href={ssoSignInHref(toReturnPath(location).href)} />}
            >
              Continue with SSO
            </Button>
          </Field>
        ) : null}
        {options.google ? (
          <GoogleButton
            clientId={options.google.clientId}
            onSignedIn={onSignedIn}
            onSecondFactor={onSecondFactor}
          />
        ) : null}
        {(options.google || options.sso) && email ? (
          <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
            Or continue with email
          </FieldSeparator>
        ) : null}
        {email ? (
          <form action={action}>
            <FieldGroup>
              <Field data-invalid={error ? true : undefined}>
                <FieldLabel htmlFor="email">E-mailadres</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  defaultValue={error?.email ?? typed ?? prefill_email}
                  placeholder="naam@voorbeeld.nl"
                  autoComplete="email"
                  aria-invalid={error ? true : undefined}
                  required
                />
                <FieldError>{error?.message}</FieldError>
                {error?.setPassword ? (
                  <FieldDescription>
                    <Link to="/forgot-password" search={{ email: error.email }}>
                      Set a password
                    </Link>
                  </FieldDescription>
                ) : null}
              </Field>
              <Button type="submit" disabled={pending}>
                {pending ? <Spinner data-icon="inline-start" /> : null}
                Doorgaan
              </Button>
            </FieldGroup>
          </form>
        ) : null}
        {options.signUp ? (
          <FieldDescription className="text-center">
            Don&apos;t have an account?{' '}
            <Link to="/sign-up" search={true}>
              Sign up
            </Link>
          </FieldDescription>
        ) : null}
      </FieldGroup>
    </AuthCard>
  )
}

function PasswordStep({
  email,
  onChangeEmail,
  onUseCode,
  onEmailCode,
  onSignedIn,
  onSecondFactor,
}: {
  email: string
  onChangeEmail: () => void
  onUseCode: (() => void) | undefined
  onEmailCode: () => void
  onSignedIn: () => Promise<never>
  onSecondFactor: (opensOn: OpensOn) => void
}) {
  const submit = useServerFn(signIn)
  const [error, action, pending] = useActionState<string | null, FormData>(
    async (_previous, fields) => {
      const answer = await submit({
        data: { email, password: String(fields.get('password')) },
      })
      if (answer.message !== null) return answer.message
      if (answer.outcome.status === 'authenticatorRequired') {
        onSecondFactor(answer.outcome.step)
      } else if (answer.outcome.status === 'emailCodeRequired') {
        onEmailCode()
      } else {
        await onSignedIn()
      }
      return null
    },
    null,
  )

  return (
    <AuthCard title="Enter your password" description="Sign in to your account">
      <form action={action}>
        <FieldGroup>
          <EmailLine email={email} onChange={onChangeEmail} />
          <Field data-invalid={error ? true : undefined}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Link
                to="/forgot-password"
                search={(previous) => ({ ...previous, email })}
                className="ml-auto text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Forgot your password?
              </Link>
            </div>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              autoFocus
              aria-invalid={error ? true : undefined}
              required
            />
            <FieldError>{error}</FieldError>
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Sign in
          </Button>
          {onUseCode ? (
            <>
              <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
                Or
              </FieldSeparator>
              <Button type="button" variant="outline" onClick={onUseCode}>
                Email me a code instead
              </Button>
            </>
          ) : null}
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

function CodeStep({
  email,
  sendOnOpen,
  onChangeEmail,
  onUsePassword,
  onSignedIn,
  onSecondFactor,
}: {
  email: string
  sendOnOpen: boolean
  onChangeEmail: () => void
  onUsePassword: (() => void) | undefined
  onSignedIn: () => Promise<never>
  onSecondFactor: (opensOn: OpensOn) => void
}) {
  const send = useServerFn(sendSignInCode)
  const submit = useServerFn(signInWithCode)
  const sent = useRef(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [error, action, pending] = useActionState<string | null, FormData>(
    async (_previous, fields) => {
      const answer = await submit({
        data: { email, code: String(fields.get('code')) },
      })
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

  useEffect(() => {
    if (!sendOnOpen || sent.current) return
    sent.current = true
    void send({ data: { email } }).then((answer) =>
      setSendError(answer.message),
    )
  }, [send, email, sendOnOpen])

  return (
    <AuthCard
      title="Check je e-mail"
      description="Vul de code in die we je hebben gemaild"
    >
      <form action={action}>
        <FieldGroup>
          <EmailLine email={email} onChange={onChangeEmail} />
          <CodeField
            error={error ?? sendError ?? undefined}
            onResend={() => send({ data: { email } })}
          />
          <Button type="submit" disabled={pending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Inloggen
          </Button>
          {onUsePassword ? (
            <>
              <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
                Or
              </FieldSeparator>
              <Button type="button" variant="outline" onClick={onUsePassword}>
                Use my password instead
              </Button>
            </>
          ) : null}
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

function EmailCodeStep({
  email,
  onChangeEmail,
  onStartOver,
  onSignedIn,
  onSecondFactor,
}: {
  email: string
  onChangeEmail: () => void
  onStartOver: () => void
  onSignedIn: () => Promise<never>
  onSecondFactor: (opensOn: OpensOn) => void
}) {
  const submit = useServerFn(verifyEmailCode)
  const resend = useServerFn(resendEmailCode)
  // One message for verify and resend, so the newer answer always replaces the older one.
  const [error, setError] = useState<string | null>(null)
  const [, action, pending] = useActionState<null, FormData>(
    async (_previous, fields) => {
      const answer = await submit({
        data: { code: String(fields.get('code')) },
      })
      setError(answer.message)
      if (answer.message !== null) return null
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
    <AuthCard
      title="Check your email"
      description="Enter the code we sent to confirm it's you"
    >
      <form action={action}>
        <FieldGroup>
          <EmailLine email={email} onChange={onChangeEmail} />
          <CodeField
            error={error ?? undefined}
            onResend={() =>
              resend()
                .then((answer) => setError(answer.message))
                .catch(() =>
                  setError(
                    'De code kon niet worden verstuurd. Probeer het opnieuw.',
                  ),
                )
            }
          />
          <Button type="submit" disabled={pending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Verify
          </Button>
          <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
            Or
          </FieldSeparator>
          <Button type="button" variant="outline" onClick={onStartOver}>
            Sign in again
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}
