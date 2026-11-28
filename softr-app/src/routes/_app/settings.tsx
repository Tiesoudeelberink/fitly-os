import { useEffect, useRef, useState } from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { definePage, guardRoute, pageHead, useCurrentUser } from '@softr/sdk'
import { auth } from '@softr/sdk/server'
import { toast } from 'sonner'
import { Camera, Pencil, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '#/components/kit/confirm-dialog.tsx'
import { initials } from '#/components/kit/initials.ts'
import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from '#/components/ui/avatar.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Card, CardContent } from '#/components/ui/card.tsx'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '#/components/ui/field.tsx'
import { Input } from '#/components/ui/input.tsx'
import { Separator } from '#/components/ui/separator.tsx'
import { Spinner } from '#/components/ui/spinner.tsx'
import { APP_NAME } from '#/lib/app.ts'

/**
 * The signed-in visitor's account page: a profile card where they change their name and photo, and see
 * the email they sign in with.
 *
 * The photo controls show only where the app can store a photo (`user.avatarEditable`). After a change
 * the route context loads again, so this page and the user menu show the new name and photo. When the
 * session has ended, that reload sends the visitor to sign in.
 *
 * A refused change answers `{ success: false, error }`, and the message shown is written here, in the
 * visitor's terms, never `error.message`. Anything else throws, and the page shows a generic message.
 */

const pageSettings = definePage({
  visibility: { userGroupTypes: ['LOGGED_IN_USERS'] },
  title: 'Settings',
})

const SOMETHING_WENT_WRONG = 'Something went wrong. Please try again.'

function explain(code: string): string {
  switch (code) {
    case 'tooManyAttempts':
      return 'Too many attempts. Please try again in a few minutes.'
    case 'notAuthenticated':
      return 'Your session has ended. Sign in again to continue.'
    case 'invalidName':
      return 'That name cannot be used. Enter your full name.'
    case 'fileTooLarge':
      return 'That photo is too large. Pick one under 5 MB.'
    case 'notAnImage':
      return 'That file is not a photo. Pick a PNG, JPEG or GIF.'
    case 'invalidPhoto':
      return 'That photo cannot be used. Pick a different PNG, JPEG or GIF.'
    case 'avatarNotSupported':
      return 'This app cannot store a photo.'
    default:
      return SOMETHING_WENT_WRONG
  }
}

// A refused change, in the visitor's words.
// An ended session is also cleared here. Otherwise the page keeps the visitor signed in, and the reload can't send them to sign in.
async function refusal(code: string) {
  // A sign-out error is ignored. The visitor still goes to sign in.
  if (code === 'notAuthenticated') await auth.signOut().catch(() => undefined)
  return { ok: false as const, code, message: explain(code) }
}

const saveName = createServerFn({ method: 'POST' })
  .validator(z.object({ fullName: z.string() }))
  .handler(async ({ data }) => {
    const result = await auth.updateProfile({ fullName: data.fullName })
    if (!result.success) return refusal(result.error.code)
    return { ok: true as const, fullName: result.data.fullName }
  })

// A file reaches a server function only as FormData.
const savePhoto = createServerFn({ method: 'POST' })
  .validator((form: FormData) => {
    const avatar = form.get('avatar')
    if (!(avatar instanceof File)) throw new Error('Expected the photo as the avatar part of the form')
    return { avatar }
  })
  .handler(async ({ data }) => {
    const result = await auth.updateProfile({ avatar: data.avatar })
    if (!result.success) return refusal(result.error.code)
    return { ok: true as const }
  })

const removePhoto = createServerFn({ method: 'POST' }).handler(async () => {
  const result = await auth.removeAvatar()
  if (!result.success) {
    // A refused removal is not about a picked photo, so it gets its own words.
    if (result.error.code === 'invalidPhoto') {
      return {
        ok: false as const,
        code: result.error.code,
        message: 'The photo could not be removed. Please try again.',
      }
    }
    return refusal(result.error.code)
  }
  return { ok: true as const }
})

export const Route = createFileRoute('/_app/settings')({
  beforeLoad: guardRoute(pageSettings),
  head: pageHead(pageSettings),
  component: SettingsPage,
})

function SettingsPage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">How {APP_NAME} knows you.</p>
      </div>
      <ProfileCard />
    </div>
  )
}

const PHOTO_TYPES = 'image/png,image/jpeg,image/gif'

const MAX_PHOTO_BYTES = 5 * 1024 * 1024

function ProfileCard() {
  const user = useCurrentUser()
  const router = useRouter()
  const submitName = useServerFn(saveName)
  const submitPhoto = useServerFn(savePhoto)
  const submitRemoval = useServerFn(removePhoto)
  const fileInput = useRef<HTMLInputElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const photoButton = useRef<HTMLButtonElement>(null)
  const savedName = user?.fullName.trim() ?? ''
  const [name, setName] = useState(savedName)
  const [nameError, setNameError] = useState<string | null>(null)
  const [savingName, setSavingName] = useState(false)
  // The photo just picked. It stays in place of the saved one, so nothing flashes while the new one loads.
  const [preview, setPreview] = useState<string | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)
  const nameChanged = name.trim() !== savedName
  const refocusName = useRef(false)

  // Save leaves once the name is saved. If it took the focus with it, focus goes back to the field.
  useEffect(() => {
    if (nameChanged || !refocusName.current) return
    refocusName.current = false
    if (document.activeElement === document.body) nameInput.current?.focus()
  }, [nameChanged])

  // Frees a picked photo once another replaces it, or the page closes.
  useEffect(() => {
    return () => {
      if (preview !== null) URL.revokeObjectURL(preview)
    }
  }, [preview])

  // Shows why a change was refused.
  // An ended session also reloads the page, and the page's guard sends the visitor to sign in.
  async function refused(result: { code: string; message: string }) {
    toast.error(result.message)
    if (result.code === 'notAuthenticated') await router.invalidate()
  }

  async function changeName() {
    setSavingName(true)
    let saved = false
    try {
      const result = await submitName({ data: { fullName: name.trim() } })
      if (!result.ok) {
        if (result.code === 'notAuthenticated') await refused(result)
        else setNameError(result.message)
        return
      }
      saved = true
      refocusName.current = true
      setName(result.fullName)
      setNameError(null)
      toast('Name saved')
      await router.invalidate()
    } catch {
      // A reload that fails after the save is not a failed save.
      if (!saved) setNameError(SOMETHING_WENT_WRONG)
    } finally {
      setSavingName(false)
    }
  }

  async function changePhoto(file: File) {
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error(explain('fileTooLarge'))
      return
    }
    setPreview(URL.createObjectURL(file))
    setPhotoBusy(true)
    try {
      const form = new FormData()
      form.set('avatar', file)
      const result = await submitPhoto({ data: form })
      if (!result.ok) {
        setPreview(null)
        await refused(result)
        return
      }
      await router.invalidate()
      toast('Photo updated')
    } catch {
      setPreview(null)
      toast.error(SOMETHING_WENT_WRONG)
    } finally {
      setPhotoBusy(false)
    }
  }

  async function removeCurrentPhoto() {
    setPhotoBusy(true)
    try {
      const result = await submitRemoval()
      if (!result.ok) {
        await refused(result)
        return
      }
      await router.invalidate()
      setPreview(null)
      toast('Photo removed')
    } catch {
      toast.error(SOMETHING_WENT_WRONG)
    } finally {
      setPhotoBusy(false)
      setConfirmingRemoval(false)
    }
  }

  return (
    <Card className="pt-0">
      <div aria-hidden="true" className="h-24 bg-linear-to-r from-primary/20 via-primary/10 to-primary/5 sm:h-32" />
      <CardContent className="space-y-6">
        {/* Pulls the avatar up so it overlaps the banner. Tied to the banner's height. */}
        <div className="-mt-16 flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="relative w-fit">
            {/* Opaque, with a ring in the card's colour, so a photo with see-through parts sits cleanly on the banner. */}
            <Avatar className="size-24 bg-card ring-4 ring-card">
              <AvatarImage src={preview ?? user?.avatarUrl ?? undefined} alt="" />
              {/* The theme's fallback, with text big enough for this avatar. */}
              <AvatarFallback className="text-2xl">{initials(savedName || user?.email || '?')}</AvatarFallback>
              {user?.avatarEditable ? (
                // The whole photo is the button: hover or focus shows a camera over it. It sits above the avatar's border.
                <button
                  ref={photoButton}
                  type="button"
                  aria-label="Change photo"
                  disabled={photoBusy}
                  className="group/photo absolute inset-0 z-10 rounded-[inherit] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none"
                  onClick={() => fileInput.current?.click()}
                >
                  <span className="absolute inset-0 flex items-center justify-center rounded-[inherit] bg-foreground/50 text-background opacity-0 transition-opacity group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100">
                    <Camera className="size-6" />
                  </span>
                </button>
              ) : null}
              {photoBusy ? (
                <span className="absolute inset-0 z-10 flex items-center justify-center rounded-[inherit] bg-background/60">
                  <Spinner className="size-6" />
                </span>
              ) : null}
            </Avatar>
            {user?.avatarEditable ? (
              <>
                {/* Part of the badge sits outside the round photo button, so the badge opens the picker itself. */}
                {/* It stays outside the avatar, whose size rules would shrink it. Its ring is the card's colour, as it sits on the card. */}
                <AvatarBadge
                  aria-hidden="true"
                  className="size-7 cursor-pointer ring-card [&>svg]:size-3.5"
                  onClick={() => {
                    if (!photoBusy) fileInput.current?.click()
                  }}
                >
                  <Pencil />
                </AvatarBadge>
                <input
                  ref={fileInput}
                  type="file"
                  accept={PHOTO_TYPES}
                  className="hidden"
                  onChange={event => {
                    const file = event.target.files?.[0]
                    // Cleared, so picking the same file again still fires.
                    event.target.value = ''
                    if (file !== undefined) void changePhoto(file)
                  }}
                />
              </>
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xl font-semibold tracking-tight">{savedName || user?.email}</p>
            <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
          </div>
          {user?.avatarEditable && user.avatarUrl !== null ? (
            <Button variant="ghost" size="sm" className="w-fit" disabled={photoBusy} onClick={() => setConfirmingRemoval(true)}>
              <Trash2 />
              Remove photo
            </Button>
          ) : null}
        </div>

        <Separator />

        <form
          className="space-y-4"
          onSubmit={event => {
            event.preventDefault()
            if (nameChanged && name.trim() !== '' && !savingName) void changeName()
          }}
        >
          <FieldGroup>
            <Field data-invalid={nameError !== null ? true : undefined}>
              <FieldLabel htmlFor="profile-name">Name</FieldLabel>
              <Input
                ref={nameInput}
                id="profile-name"
                autoComplete="name"
                value={name}
                // Read-only, not disabled, so the field keeps focus while it saves.
                readOnly={savingName}
                aria-invalid={nameError !== null ? true : undefined}
                onChange={event => {
                  setName(event.target.value)
                  setNameError(null)
                }}
              />
              <FieldError>{nameError}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="profile-email">Email</FieldLabel>
              <Input id="profile-email" type="email" value={user?.email ?? ''} readOnly className="bg-muted text-muted-foreground" />
              <FieldDescription>The address you sign in with.</FieldDescription>
            </Field>
          </FieldGroup>
          {nameChanged ? (
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={savingName}
                onClick={() => {
                  setName(savedName)
                  setNameError(null)
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingName || name.trim() === ''}>
                {savingName ? 'Saving…' : 'Save'}
              </Button>
            </div>
          ) : null}
        </form>
      </CardContent>
      <ConfirmDialog
        open={confirmingRemoval}
        onOpenChange={setConfirmingRemoval}
        title="Remove your photo?"
        description="Your initials show in its place. You can add a photo again at any time."
        confirmLabel="Remove photo"
        pending={photoBusy}
        // Remove photo goes with the photo, so focus then moves to the photo itself.
        finalFocus={user?.avatarUrl ? undefined : photoButton}
        onConfirm={() => void removeCurrentPhoto()}
      />
    </Card>
  )
}
