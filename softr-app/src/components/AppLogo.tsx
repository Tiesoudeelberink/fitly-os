import type { ReactNode } from 'react'
import { getLogo } from '@softr/sdk'
import type { LogoFile } from '@softr/sdk'
import { LogoIcon } from '@softr/sdk/logo-icon'
import { APP_NAME } from '#/lib/app.ts'
import { cn } from '#/lib/utils.ts'

type Surface = 'page' | 'sidebar'
type Size = 'sm' | 'md' | 'lg'

type AppLogoProps = {
  /** What the logo sits on. It picks the colours, and the image for a light or a dark background. */
  surface?: Surface
  /** Shows the app's name too: the horizontal image, or the name as text beside the mark. */
  withName?: boolean
  /** The height: 20, 24 or 32 px. */
  size?: Size
  className?: string
}

/**
 * The app's logo, as `logo` in softr.json sets it, and the app's name, `APP_NAME`. Every place that shows
 * the brand renders this and nothing beside it: no tile, no icon, no name of its own. The theme picks the
 * colours. On the sidebar, the name hides while the sidebar is collapsed to icons.
 */
export function AppLogo({
  surface = 'page',
  withName = false,
  size = 'md',
  className,
}: AppLogoProps) {
  const logo = getLogo()
  const { square, horizontal } = logo.source === 'image' ? logo.image : {}
  const look = SURFACES[surface]

  // The logo without the name: the square image, else the icon. `alt` is empty beside the name text.
  const mark = (alt: string) =>
    square ? (
      <Picture
        file={square}
        alt={alt}
        surface={surface}
        className={cn('shrink-0 object-contain', SQUARES[size])}
      />
    ) : (
      <Icon label={alt} className={cn(SQUARES[size], look.icon)} />
    )

  let brand: ReactNode
  if (!withName) {
    brand = mark(APP_NAME)
  } else if (horizontal === undefined) {
    brand = (
      <>
        {mark('')}
        <span
          className={cn(
            'truncate font-medium',
            look.name,
            surface === 'sidebar' && 'group-data-[collapsible=icon]:hidden',
          )}
        >
          {APP_NAME}
        </span>
      </>
    )
  } else {
    const wide = (
      <Picture
        file={horizontal}
        alt={APP_NAME}
        surface={surface}
        className={cn('w-auto max-w-full object-contain', HEIGHTS[size])}
      />
    )
    // A sidebar collapsed to icons has no room for the name, so the mark takes the image's place.
    brand =
      surface === 'page' ? (
        wide
      ) : (
        <>
          <span className="contents group-data-[collapsible=icon]:hidden">
            {wide}
          </span>
          <span className="hidden group-data-[collapsible=icon]:contents">
            {mark(APP_NAME)}
          </span>
        </>
      )
  }

  return (
    <span
      data-kit="app-logo"
      className={cn('flex min-w-0 max-w-full items-center gap-2', className)}
    >
      {brand}
    </span>
  )
}

/** The image for light backgrounds, and the one for dark backgrounds when there is one. The theme shows one of the two. */
function Picture({
  file,
  alt,
  surface,
  className,
}: {
  file: LogoFile
  alt: string
  surface: Surface
  className: string
}) {
  if (file.onDark === undefined) {
    return <img src={file.onLight} alt={alt} className={className} />
  }
  const look = SURFACES[surface]
  return (
    <>
      <img
        src={file.onLight}
        alt={alt}
        className={cn(className, look.onLight)}
      />
      <img src={file.onDark} alt={alt} className={cn(className, look.onDark)} />
    </>
  )
}

/** The logo's icon at the full height of its box. */
function Icon({ label, className }: { label: string; className: string }) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={cn('shrink-0', className)}
    >
      {/* Important, so it wins over a parent's size for its icons, as a sidebar menu button sets. */}
      <LogoIcon aria-hidden className="size-full!" />
    </span>
  )
}

const SURFACES = {
  page: {
    icon: 'text-primary',
    name: 'text-foreground',
    onLight: '[display:var(--page-logo-on-light,block)]',
    onDark: '[display:var(--page-logo-on-dark,none)]',
  },
  sidebar: {
    icon: 'text-sidebar-primary',
    name: 'text-sidebar-foreground',
    onLight: '[display:var(--sidebar-logo-on-light,block)]',
    onDark: '[display:var(--sidebar-logo-on-dark,none)]',
  },
} satisfies Record<Surface, Record<string, string>>

const SQUARES = { sm: 'size-5', md: 'size-6', lg: 'size-8' } satisfies Record<
  Size,
  string
>

const HEIGHTS = { sm: 'h-5', md: 'h-6', lg: 'h-8' } satisfies Record<
  Size,
  string
>
