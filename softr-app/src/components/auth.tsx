import {
  useActionState,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { toReturnPath, useAuthSettings } from '@softr/sdk'
import { auth } from '@softr/sdk/server'
import { z } from 'zod'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import {
  Check,
  CircleAlert,
  Circle,
  CircleCheck,
  Copy,
  Download,
  Printer,
  TimerOff,
  UserX,
} from 'lucide-react'
import { APP_NAME } from '#/lib/app.ts'
import { useIsMobile } from '#/hooks/use-mobile.ts'
import { Alert, AlertTitle } from '#/components/ui/alert.tsx'
import { Avatar, AvatarFallback } from '#/components/ui/avatar.tsx'
import { Button } from '#/components/ui/button.tsx'
import { ButtonGroup } from '#/components/ui/button-group.tsx'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '#/components/ui/card.tsx'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '#/components/ui/input-group.tsx'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from '#/components/ui/input-otp.tsx'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemMedia,
  ItemTitle,
} from '#/components/ui/item.tsx'
import { Spinner } from '#/components/ui/spinner.tsx'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '#/components/ui/empty.tsx'

export type OpensOn = 'verify' | 'setup' | 'setupOptional'

// The return path reloads the page. The promise never settles, so an action
// awaiting it keeps its spinner on until the page unloads.
export function useGoToReturnPath() {
  const navigate = useNavigate()
  const location = useLocation()
  return () => {
    void navigate(toReturnPath(location))
    return new Promise<never>(() => {})
  }
}

function CodeSlots({ invalid }: { invalid: boolean }) {
  const slot = (index: number) => (
    <InputOTPSlot
      key={index}
      index={index}
      aria-invalid={invalid || undefined}
      className="h-11 w-10 text-lg sm:h-12 sm:w-11 sm:text-xl"
    />
  )

  return (
    <>
      <InputOTPGroup>{[0, 1, 2].map(slot)}</InputOTPGroup>
      <InputOTPSeparator />
      <InputOTPGroup>{[3, 4, 5].map(slot)}</InputOTPGroup>
    </>
  )
}

export function AuthCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardHeader className="justify-items-center text-center">
        <CardTitle className="text-xl">{title}</CardTitle>
        <CardDescription className="text-balance">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export function StatusCard({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <Empty className="gap-(--card-spacing) px-(--card-spacing) py-0">
        <EmptyHeader className="gap-1">
          <EmptyMedia variant="icon">{icon}</EmptyMedia>
          <EmptyTitle className="text-xl tracking-normal">{title}</EmptyTitle>
          <EmptyDescription className="leading-normal">
            {description}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>{children}</EmptyContent>
      </Empty>
    </Card>
  )
}

export function EmailLine({
  email,
  onChange,
}: {
  email: string
  onChange?: () => void
}) {
  return (
    <Item variant="outline" size="sm">
      <ItemMedia>
        <Avatar size="sm">
          <AvatarFallback className="uppercase">
            {email.charAt(0)}
          </AvatarFallback>
        </Avatar>
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="block max-w-full truncate">{email}</ItemTitle>
      </ItemContent>
      {onChange ? (
        <ItemActions>
          <Button type="button" variant="link" size="xs" onClick={onChange}>
            Change
          </Button>
        </ItemActions>
      ) : null}
    </Item>
  )
}

export function CodeField({
  error,
  onResend,
}: {
  error?: string
  onResend: () => Promise<unknown>
}) {
  const [seconds, setSeconds] = useState(60)
  const [code, setCode] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (seconds === 0) return
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [seconds])

  // React resets the form after its action runs. InputOTP does not hear the reset, so clear it here.
  useEffect(() => {
    const form = input.current?.form
    if (!form) return
    const clear = () => setCode('')
    form.addEventListener('reset', clear)
    return () => form.removeEventListener('reset', clear)
  }, [])

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor="code" className="sr-only">
        Verification code
      </FieldLabel>
      <InputOTP
        ref={input}
        id="code"
        name="code"
        value={code}
        onChange={setCode}
        onComplete={() => input.current?.form?.requestSubmit()}
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        autoComplete="one-time-code"
        containerClassName="justify-center"
        autoFocus
        required
      >
        <CodeSlots invalid={Boolean(error)} />
      </InputOTP>
      <FieldError className="text-center">{error}</FieldError>
      <FieldDescription className="text-center">
        Didn&apos;t get it?{' '}
        {seconds > 0 ? (
          <span className="tabular-nums">
            Resend in 0:{String(seconds).padStart(2, '0')}
          </span>
        ) : (
          <button
            type="button"
            className="underline underline-offset-4 hover:text-primary"
            onClick={() => {
              setSeconds(60)
              void onResend()
            }}
          >
            Resend code
          </button>
        )}
      </FieldDescription>
    </Field>
  )
}

export const strongPasswordRules = [
  {
    label: '12+ characters',
    test: (password: string) => password.length >= 12,
  },
  {
    label: 'Upper & lowercase',
    test: (password: string) =>
      /[a-z]/.test(password) && /[A-Z]/.test(password),
  },
  { label: 'A number', test: (password: string) => /\d/.test(password) },
  {
    label: 'A symbol',
    // Softr checks with \W, so '_' does not count as a symbol.
    test: (password: string) => /\W/.test(password),
  },
]

export function PasswordChecklist({ password }: { password: string }) {
  const met = strongPasswordRules.filter((rule) => rule.test(password)).length

  return (
    <div className="flex flex-col gap-2 text-sm text-muted-foreground">
      <div className="grid grid-cols-4 gap-1">
        {strongPasswordRules.map((rule, index) => (
          <div
            key={rule.label}
            className={
              index < met
                ? 'h-1 rounded-full bg-primary transition-colors'
                : 'h-1 rounded-full bg-muted transition-colors'
            }
          />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
        {strongPasswordRules.map((rule) =>
          rule.test(password) ? (
            <li
              key={rule.label}
              className="flex items-center gap-2 text-foreground"
            >
              <CircleCheck className="size-4" />
              {rule.label}
            </li>
          ) : (
            <li key={rule.label} className="flex items-center gap-2">
              <Circle className="size-4" />
              {rule.label}
            </li>
          ),
        )}
      </ul>
    </div>
  )
}

export function LinkExpiredCard({
  title,
  action,
}: {
  title: string
  action: { label: string; to: '/login' | '/forgot-password' }
}) {
  return (
    <StatusCard
      icon={<TimerOff />}
      title={title}
      description="Links like this one work for a limited time"
    >
      <Button
        className="w-full"
        nativeButton={false}
        render={
          <Link
            to={action.to}
            search={({ token, 'magic-token': magicToken, ...rest }) => rest}
          />
        }
      >
        {action.label}
      </Button>
    </StatusCard>
  )
}

export const userLimitMessage =
  'The app has reached the user limit of its plan. Contact the app owner for help.'

export const notInPlanMessage =
  'This sign-in method is not included in the app’s plan. Contact the app owner for help.'

export const secondFactorNotInPlanMessage =
  'This sign-in step is not included in the app’s plan. Contact the app owner for help.'

export function UserLimitCard() {
  return (
    <StatusCard
      icon={<UserX />}
      title="The app has reached its user limit"
      description="Contact the app owner for help."
    >
      <Button
        variant="outline"
        className="w-full"
        nativeButton={false}
        render={
          <Link
            to="/login"
            search={({ token, 'magic-token': magicToken, ...rest }) => rest}
          />
        }
      >
        Go to log in
      </Button>
    </StatusCard>
  )
}

export function SecondFactorNotInPlanCard() {
  return (
    <StatusCard
      icon={<UserX />}
      title="This sign-in step is not included in the app’s plan"
      description="Contact the app owner for help."
    >
      <Button
        variant="outline"
        className="w-full"
        nativeButton={false}
        render={
          <Link
            to="/login"
            search={({ token, 'magic-token': magicToken, ...rest }) => rest}
          />
        }
      >
        Go to log in
      </Button>
    </StatusCard>
  )
}

export const checkPasswordLink = createServerFn({ method: 'POST' })
  .validator(z.object({ token: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.checkPasswordLink(data)
    if (!result.success) {
      return result.error.code === 'userLimitReached'
        ? { name: 'userLimitReached' as const }
        : { name: 'expired' as const }
    }
    return { name: 'password' as const, email: result.data.email }
  })

const setPasswordWithLink = createServerFn({ method: 'POST' })
  .validator(z.object({ token: z.string(), password: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.setPasswordWithLink(data)
    if (!result.success) {
      switch (result.error.code) {
        case 'linkExpired':
          return { message: 'This link has expired.', expired: true }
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
          return { message: 'Could not set the password. Try again.' }
      }
    }

    return { message: null, outcome: result.data }
  })

export function SetPasswordStep({
  title,
  token,
  email,
  onExpired,
  onSignedIn,
  onSecondFactor,
}: {
  title: string
  token: string
  email: string
  onExpired: () => void
  onSignedIn: () => Promise<never>
  onSecondFactor: (opensOn: OpensOn) => void
}) {
  const options = useAuthSettings()
  const submit = useServerFn(setPasswordWithLink)
  const [password, setPassword] = useState('')
  const [error, action, pending] = useActionState<string | null, FormData>(
    async (_previous, fields) => {
      if (fields.get('repeatPassword') !== password) {
        return "Passwords don't match."
      }
      const answer = await submit({ data: { token, password } })
      if (answer.expired) {
        onExpired()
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
    <AuthCard
      title={title}
      description="Choose the password you will sign in with"
    >
      <form action={action}>
        <FieldGroup>
          <EmailLine email={email} />
          <Field>
            <FieldLabel htmlFor="password">New password</FieldLabel>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
            {options.strongPasswords ? (
              <PasswordChecklist password={password} />
            ) : null}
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
              (options.strongPasswords &&
                !strongPasswordRules.every((rule) => rule.test(password)))
            }
          >
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Set password
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

declare global {
  var google: {
    accounts: {
      id: {
        initialize: (options: {
          client_id: string
          callback: (response: { credential: string }) => void
        }) => void
        renderButton: (
          parent: HTMLElement,
          options: {
            text: string
            width: number
            size: 'medium'
            logo_alignment: 'center'
            locale: string
          },
        ) => void
      }
    }
  }
}

const GoogleClaims = z.object({
  email: z.string(),
  name: z.string().optional(),
})

const signInWithGoogle = createServerFn({ method: 'POST' })
  .validator(z.object({ token: z.string() }))
  .handler(async ({ data }) => {
    const payload = z.string().parse(data.token.split('.')[1])
    const claims = GoogleClaims.parse(
      JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))),
    )
    const result = await auth.signInWithGoogle({
      email: claims.email,
      token: data.token,
      fullName: claims.name,
    })
    if (!result.success) {
      switch (result.error.code) {
        case 'emailDomainNotAllowed':
          return {
            message:
              "You don't have the required email domain to join this application.",
          }
        case 'tooManyAttempts':
          return {
            message: 'Too many attempts. Try again in a few minutes.',
          }
        case 'notEnabled':
          return { message: 'Google sign in is not available.' }
        case 'secondFactorNotEnabled':
          return { message: secondFactorNotInPlanMessage }
        case 'userLimitReached':
          return { message: userLimitMessage }
        default:
          return { message: 'Google sign in failed. Try again.' }
      }
    }

    return { message: null, outcome: result.data }
  })

export function GoogleButton({
  clientId,
  onSignedIn,
  onSecondFactor,
}: {
  clientId: string
  onSignedIn: () => Promise<never>
  onSecondFactor: (opensOn: OpensOn) => void
}) {
  const submit = useServerFn(signInWithGoogle)
  const [error, setError] = useState<string | null>(null)
  const container = useRef<HTMLDivElement>(null)

  const signIn = useEffectEvent(async (credential: string) => {
    const answer = await submit({ data: { token: credential } })
    if (answer.message !== null) return setError(answer.message)
    if (answer.outcome.status === 'authenticatorRequired') {
      return onSecondFactor(answer.outcome.step)
    }
    await onSignedIn()
  })

  useEffect(() => {
    const render = () => {
      if (container.current === null) return
      google.accounts.id.initialize({
        client_id: clientId,
        callback: ({ credential }) => signIn(credential),
      })
      google.accounts.id.renderButton(container.current, {
        text: 'continue_with',
        width: container.current.offsetWidth,
        size: 'medium',
        logo_alignment: 'center',
        locale: document.documentElement.lang,
      })
    }
    if ('google' in window) return render()
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = render
    document.head.append(script)
  }, [clientId])

  return (
    <Field>
      <div ref={container} className="flex h-8 justify-center scheme-light" />
      {error ? (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>{error}</AlertTitle>
        </Alert>
      ) : null}
    </Field>
  )
}

const verifyAuthenticator = createServerFn({ method: 'POST' })
  .validator(
    z.union([
      z.object({ code: z.string() }),
      z.object({ backupCode: z.string() }),
    ]),
  )
  .handler(async ({ data }) => {
    const result = await auth.verifyAuthenticator(data)
    if (!result.success) {
      switch (result.error.code) {
        case 'invalidCode':
          return {
            message:
              'code' in data
                ? "That code didn't work. Try again."
                : "That backup code isn't valid or was already used.",
          }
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
          return { message: 'Could not check that code. Try again.' }
      }
    }

    return { message: null }
  })

const startAuthenticatorSetup = createServerFn({ method: 'POST' }).handler(
  async () => {
    const result = await auth.startAuthenticatorSetup()
    if (!result.success) {
      return {
        message: 'Failed to start authenticator setup. Refresh and try again.',
      }
    }

    return { message: null, setup: result.data }
  },
)

const confirmAuthenticatorSetup = createServerFn({ method: 'POST' })
  .validator(z.object({ code: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.confirmAuthenticatorSetup(data)
    if (!result.success) {
      switch (result.error.code) {
        case 'invalidCode':
          return { message: "That code didn't work. Try again." }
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
          return { message: 'Could not finish setup. Try again.' }
      }
    }

    return { message: null, backupCodes: result.data.backupCodes }
  })

const skipAuthenticatorSetup = createServerFn({ method: 'POST' }).handler(
  async () => {
    const result = await auth.skipAuthenticatorSetup()
    if (!result.success) {
      return {
        message:
          result.error.code === 'userLimitReached'
            ? userLimitMessage
            : result.error.code === 'secondFactorNotEnabled'
              ? secondFactorNotInPlanMessage
              : result.error.code === 'notEnabled'
                ? notInPlanMessage
                : 'Could not skip setup. Try again.',
      }
    }

    return { message: null }
  },
)

type SecondFactor =
  | { name: OpensOn }
  | { name: 'backupCode' }
  | { name: 'backupCodes'; codes: Array<string> }

export function SecondFactorStep({ opensOn }: { opensOn: OpensOn }) {
  const [step, setStep] = useState<SecondFactor>({ name: opensOn })
  const onDone = useGoToReturnPath()

  switch (step.name) {
    case 'verify':
      return (
        <TotpChallenge
          onDone={onDone}
          onUseBackupCode={() => setStep({ name: 'backupCode' })}
        />
      )
    case 'backupCode':
      return (
        <BackupCodeChallenge
          onDone={onDone}
          onBack={() => setStep({ name: 'verify' })}
        />
      )
    case 'setupOptional':
      return (
        <SetupPrompt
          onSkipped={onDone}
          onSetUp={() => setStep({ name: 'setup' })}
        />
      )
    case 'setup':
      return (
        <ScanStep
          onConfirmed={(codes) => setStep({ name: 'backupCodes', codes })}
        />
      )
    case 'backupCodes':
      return <BackupCodesStep codes={step.codes} onContinue={onDone} />
  }
}

function TotpChallenge({
  onDone,
  onUseBackupCode,
}: {
  onDone: () => Promise<never>
  onUseBackupCode: () => void
}) {
  const submit = useServerFn(verifyAuthenticator)
  const [code, setCode] = useState('')
  const [error, action, pending] = useActionState<string | null>(async () => {
    const answer = await submit({ data: { code } })
    if (answer.message !== null) return answer.message
    await onDone()
    return null
  }, null)

  return (
    <AuthCard
      title="Two-step verification"
      description="Enter the code from your authenticator app"
    >
      <form action={action}>
        <FieldGroup>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="code" className="sr-only">
              Authenticator code
            </FieldLabel>
            <InputOTP
              id="code"
              value={code}
              onChange={setCode}
              maxLength={6}
              pattern={REGEXP_ONLY_DIGITS}
              containerClassName="justify-center"
              autoComplete="one-time-code"
              autoFocus
              required
            >
              <CodeSlots invalid={Boolean(error)} />
            </InputOTP>
            <FieldError className="text-center">{error}</FieldError>
          </Field>
          <Field>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              Verify
            </Button>
            <FieldDescription className="text-center">
              Lost your device?{' '}
              <button
                type="button"
                className="underline underline-offset-4 hover:text-primary"
                onClick={onUseBackupCode}
              >
                Use a backup code
              </button>
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

function BackupCodeChallenge({
  onDone,
  onBack,
}: {
  onDone: () => Promise<never>
  onBack: () => void
}) {
  const submit = useServerFn(verifyAuthenticator)
  const [backupCode, setBackupCode] = useState('')
  const [error, action, pending] = useActionState<string | null>(async () => {
    const answer = await submit({ data: { backupCode } })
    if (answer.message !== null) return answer.message
    await onDone()
    return null
  }, null)

  return (
    <AuthCard
      title="Enter a backup code"
      description="Enter one of the codes you saved"
    >
      <form action={action}>
        <FieldGroup>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="backupCode">Backup code</FieldLabel>
            <Input
              id="backupCode"
              value={backupCode}
              onChange={(event) =>
                setBackupCode(event.target.value.replace(/\s/g, ''))
              }
              className="font-mono"
              autoComplete="one-time-code"
              aria-invalid={error ? true : undefined}
              autoFocus
              required
            />
            <FieldError>{error}</FieldError>
          </Field>
          <Field>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner data-icon="inline-start" /> : null}
              Verify
            </Button>
            <FieldDescription className="text-center">
              Have your device?{' '}
              <button
                type="button"
                className="underline underline-offset-4 hover:text-primary"
                onClick={onBack}
              >
                Use your authenticator app
              </button>
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

function SetupPrompt({
  onSkipped,
  onSetUp,
}: {
  onSkipped: () => Promise<never>
  onSetUp: () => void
}) {
  const skip = useServerFn(skipAuthenticatorSetup)
  const [error, skipAction, pending] = useActionState<string | null>(
    async () => {
      const answer = await skip()
      if (answer.message !== null) return answer.message
      await onSkipped()
      return null
    },
    null,
  )

  return (
    <AuthCard
      title="Secure your account"
      description="Add an authenticator app to your account"
    >
      <form action={skipAction}>
        <Field>
          <Button type="button" onClick={onSetUp}>
            Set up authenticator
          </Button>
          <Button type="submit" variant="ghost" disabled={pending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            Skip for now
          </Button>
          {error ? (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertTitle>{error}</AlertTitle>
            </Alert>
          ) : null}
        </Field>
      </form>
    </AuthCard>
  )
}

function ScanStep({
  onConfirmed,
}: {
  onConfirmed: (codes: Array<string>) => void
}) {
  const start = useServerFn(startAuthenticatorSetup)
  const confirm = useServerFn(confirmAuthenticatorSetup)
  const isMobile = useIsMobile()
  const started = useRef(false)
  const [setup, setSetup] = useState<Awaited<ReturnType<typeof start>> | null>(
    null,
  )
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    void start().then(setSetup)
  }, [start])

  const onCode = async (value: string) => {
    setCode(value)
    if (value.length < 6) return
    setChecking(true)
    const answer = await confirm({ data: { code: value } })
    setChecking(false)
    if (answer.message !== null) {
      setCode('')
      return setError(answer.message)
    }
    onConfirmed(answer.backupCodes)
  }

  const description = isMobile
    ? 'Add this account to your authenticator app'
    : 'Scan the QR code with your authenticator app'

  if (setup !== null && setup.message !== null) {
    return (
      <AuthCard title="Set up your authenticator" description={description}>
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>{setup.message}</AlertTitle>
        </Alert>
      </AuthCard>
    )
  }

  const secret = setup
    ? new URL(setup.setup.otpauthUri).searchParams.get('secret')
    : null

  return (
    <AuthCard title="Set up your authenticator" description={description}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void onCode(code)
        }}
      >
        <FieldGroup>
          {isMobile ? (
            <Button
              nativeButton={false}
              render={<a href={setup?.setup.otpauthUri} />}
            >
              Open authenticator app
            </Button>
          ) : setup ? (
            <div className="mx-auto size-44 overflow-hidden rounded-xl bg-white ring-1 ring-foreground/10">
              <img
                src={`data:image/png;base64,${setup.setup.qrPngBase64}`}
                alt="Authenticator setup QR code"
                className="size-full scale-125"
              />
            </div>
          ) : (
            <div className="mx-auto flex size-44 items-center justify-center rounded-xl text-muted-foreground ring-1 ring-foreground/10">
              <Spinner />
            </div>
          )}
          <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
            Or enter the key
          </FieldSeparator>
          <Field>
            <FieldLabel htmlFor="secret" className="sr-only">
              Setup key
            </FieldLabel>
            <CopyableSecret secret={secret ?? ''} />
          </Field>
          <Field
            data-invalid={error ? true : undefined}
            className="items-center"
          >
            <FieldLabel htmlFor="code" className="justify-center">
              Code from the app
            </FieldLabel>
            <InputOTP
              id="code"
              value={code}
              onChange={(value) => void onCode(value)}
              maxLength={6}
              pattern={REGEXP_ONLY_DIGITS}
              containerClassName="justify-center"
              autoComplete="one-time-code"
              disabled={setup === null || checking}
              required
            >
              <CodeSlots invalid={Boolean(error)} />
            </InputOTP>
            <FieldError className="text-center">{error}</FieldError>
          </Field>
          <Button type="submit" disabled={setup === null || checking}>
            {checking ? <Spinner data-icon="inline-start" /> : null}
            Turn on
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  )
}

function CopyableSecret({ secret }: { secret: string }) {
  const [copied, setCopied] = useState(false)

  return (
    <InputGroup>
      <InputGroupInput
        id="secret"
        value={secret.match(/.{1,4}/g)?.join(' ') ?? secret}
        className="font-mono text-xs md:text-xs"
        readOnly
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          aria-label="Copy the key"
          size="icon-xs"
          disabled={secret === ''}
          onClick={() => {
            void navigator.clipboard.writeText(secret)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
          }}
        >
          {copied ? <Check /> : <Copy />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}

function BackupCodesStep({
  codes,
  onContinue,
}: {
  codes: Array<string>
  onContinue: () => void
}) {
  const [copied, setCopied] = useState(false)
  const text = codes.join('\n')

  return (
    <AuthCard
      title="Save your backup codes"
      description="Use them to sign in if you lose your device"
    >
      <FieldGroup>
        <Field>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg bg-muted p-4 text-center font-mono text-sm tabular-nums">
            {codes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
          <ButtonGroup className="w-full *:flex-1">
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <a
                  href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
                  download={`${APP_NAME} backup codes.txt`}
                />
              }
            >
              <Download />
              Download
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(text)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const popup = window.open('', '_blank', 'width=400,height=600')
                if (popup === null) return
                popup.document.body.innerText = text
                popup.print()
                popup.close()
              }}
            >
              <Printer />
              Print
            </Button>
          </ButtonGroup>
          <FieldDescription className="text-center">
            Each code works once. You won&apos;t see them again.
          </FieldDescription>
        </Field>
        <Button type="button" onClick={onContinue}>
          I&apos;ve saved my codes
        </Button>
      </FieldGroup>
    </AuthCard>
  )
}
