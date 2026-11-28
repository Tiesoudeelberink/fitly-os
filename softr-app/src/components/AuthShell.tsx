import type { PointerEvent, ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { AppLogo } from '#/components/AppLogo.tsx'

/**
 * The frame around the login and sign-up pages. It owns only the look. The route `src/routes/_auth.tsx`
 * owns the guard, the auth settings and the not-found card.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div data-kit="auth-shell" className="grid min-h-svh bg-background lg:grid-cols-2">
      <main className="flex items-center justify-center p-6 md:p-10">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <Link to="/" className="self-center">
            <AppLogo withName />
          </Link>
          {children}
        </div>
      </main>
      <aside
        onPointerMove={tilt}
        onPointerLeave={tilt}
        className="relative hidden flex-col overflow-hidden bg-primary p-10 text-primary-foreground lg:flex"
      >
        {/* Decoration, as in welcome-hero-dots: soft glows in the theme's tints drift slowly and lean away
            from the pointer. No motion when the visitor asks for less. */}
        <style>{DRIFT}</style>
        {PHOTO ? (
          <>
            <img
              src={PHOTO}
              alt=""
              aria-hidden
              loading="lazy"
              className="absolute inset-0 size-full scale-105 object-cover transition-[translate] duration-1000 ease-out motion-safe:translate-x-[calc(var(--px,0)*-8px)] motion-safe:translate-y-[calc(var(--py,0)*-8px)]"
            />
            <div aria-hidden className="absolute inset-0 bg-primary/80" />
          </>
        ) : null}
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -top-1/4 -left-1/4 size-[70%] transition-[translate] duration-1000 ease-out motion-safe:translate-x-[calc(var(--px,0)*-24px)] motion-safe:translate-y-[calc(var(--py,0)*-24px)]">
            <div className="size-full rounded-full bg-primary-foreground opacity-20 blur-3xl motion-safe:animate-[auth-shell-drift_38s_ease-in-out_infinite_alternate]" />
          </div>
          <div className="absolute -right-1/4 -bottom-1/4 size-[75%] transition-[translate] duration-1000 ease-out motion-safe:translate-x-[calc(var(--px,0)*-40px)] motion-safe:translate-y-[calc(var(--py,0)*-40px)]">
            <div className="size-full rounded-full bg-primary-foreground opacity-10 blur-3xl motion-safe:animate-[auth-shell-drift_46s_ease-in-out_-12s_infinite_alternate-reverse]" />
          </div>
          <div className="absolute top-1/3 left-1/3 size-1/2 transition-[translate] duration-1000 ease-out motion-safe:translate-x-[calc(var(--px,0)*16px)] motion-safe:translate-y-[calc(var(--py,0)*16px)]">
            <div className="size-full rounded-full bg-primary-foreground opacity-15 blur-3xl motion-safe:animate-[auth-shell-drift_30s_ease-in-out_-20s_infinite_alternate]" />
          </div>
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(currentColor_1px,transparent_1px)] bg-size-[24px_24px] opacity-10"
        />
      </aside>
    </div>
  )
}

/**
 * The panel's photo: a URL from the image search, or null for the glows alone. Replace only the `null`: the
 * wide type keeps the lint from calling either branch dead. Lazy, so a phone, where the panel is hidden,
 * never fetches it. The primary layer over it keeps the panel in the theme's colour in both palettes.
 */
const PHOTO = null as string | null

const DRIFT =
  '@keyframes auth-shell-drift { 50% { transform: translate(12%, -8%) scale(1.1) } 100% { transform: translate(-8%, 10%) scale(0.95) } }'

/** Sets the pointer's place on the panel, from -1 to 1, as CSS variables, so a move re-renders nothing. */
function tilt(event: PointerEvent<HTMLElement>) {
  const panel = event.currentTarget
  const box = panel.getBoundingClientRect()
  const inside = event.type === 'pointermove'
  panel.style.setProperty('--px', inside ? String(((event.clientX - box.left) / box.width) * 2 - 1) : '0')
  panel.style.setProperty('--py', inside ? String(((event.clientY - box.top) / box.height) * 2 - 1) : '0')
}
