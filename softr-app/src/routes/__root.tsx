import {
  HeadContent,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import {
  definePage,
  getSoftrContext,
  pageHead,
  useIdleTimeout,
  useUserTimezone,
  useFormatting,
  DefaultErrorOverlay,
  FormattingScope,
} from '@softr/sdk'
import type { SoftrContext } from '@softr/sdk'

import { APP_NAME } from '#/lib/app.ts'
import { NotFound } from '#/components/NotFound.tsx'
import { OfflineBadge } from '#/components/OfflineBadge.tsx'
import { ThemeProvider } from '#/components/ThemeProvider.tsx'
import { Toaster } from '#/components/ui/sonner.tsx'
import appCss from '../styles.css?url'
import '#/softr-fields.ts'

const pageSettings = definePage({})

export const Route = createRootRouteWithContext<SoftrContext>()({
  beforeLoad: async () => await getSoftrContext(),
  errorComponent: ({ error, reset }) => (
    <DefaultErrorOverlay error={error} reset={reset} />
  ),
  notFoundComponent: NotFound,
  head: (ctx) => {
    const page = pageHead(pageSettings)(ctx)
    return {
      meta: [
        {
          charSet: 'utf-8',
        },
        {
          name: 'viewport',
          content: 'width=device-width, initial-scale=1',
        },
        {
          title: APP_NAME,
        },
        ...page.meta,
      ],
      links: [
        {
          rel: 'preconnect',
          href: 'https://fonts.googleapis.com',
        },
        {
          rel: 'preconnect',
          href: 'https://fonts.gstatic.com',
          crossOrigin: 'anonymous',
        },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap',
        },
        {
          rel: 'stylesheet',
          href: appCss,
        },
        ...page.links,
      ],
    }
  },
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  useUserTimezone()
  useIdleTimeout()
  const { language, rtl } = useFormatting()

  return (
    <html
      lang={language}
      dir={rtl ? 'rtl' : 'ltr'}
      className="overscroll-y-none"
      suppressHydrationWarning
    >
      <head>
        <HeadContent />
      </head>
      <body className="font-sans antialiased [overflow-wrap:anywhere]">
        <ThemeProvider>
          {/* FITLY OS is a Dutch team tool: Dutch dates and numbers, Amsterdam time, for everyone. */}
          <FormattingScope locale="nl-NL" timeZone="Europe/Amsterdam">
            {children}
          </FormattingScope>
          <OfflineBadge />
          <Toaster />
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  )
}
