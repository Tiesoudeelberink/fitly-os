import {
  Link,
  createFileRoute,
  redirect,
  useLocation,
} from '@tanstack/react-router'
import type { LinkProps } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { useState } from 'react'
import {
  definePage,
  defineVisibility,
  guardRoute,
  isAuthorized,
  pageHead,
  useCurrentUser,
} from '@softr/sdk'
import type { PageSettings } from '@softr/sdk'
import { auth } from '@softr/sdk/server'
import {
  ChevronsUpDown,
  ChevronDown,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Sun,
  UserCog,
  Gauge,
  Users,
  ListChecks,
  MessageSquareText,
  Sparkles,
  TrendingUp,
  Clapperboard,
  NotebookPen,
  BookOpen,
  LayoutDashboard,
  CalendarRange,
  Upload,
  PanelsTopLeft,
  CalendarCheck2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  NavigationProgress,
  PageOutlet,
} from '#/components/kit/navigation-progress.tsx'
import { initials } from '#/components/kit/initials.ts'
import { Avatar, AvatarFallback, AvatarImage } from '#/components/ui/avatar.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu.tsx'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from '#/components/ui/sidebar.tsx'
import { Tabs, TabsList, TabsTrigger } from '#/components/ui/tabs.tsx'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '#/components/ui/tooltip.tsx'
import { useTheme } from '#/components/ThemeProvider.tsx'
import { APP_HOME, APP_NAME } from '#/lib/app.ts'
import { AppLogo } from '#/components/AppLogo.tsx'

/**
 * The signed-in shell: a sidebar on a desktop that becomes a drawer behind a trigger on
 * a phone, one menu item per page with the current one marked, and the visitor's photo
 * and name with a menu holding their name and email, a theme switch, their settings and Sign out.
 * Without a photo, or while it loads, the visitor's initials show instead.
 *
 * On a desktop a drag on the rail at the sidebar's edge resizes it, and opens it when it is
 * collapsed. A click on the rail or Cmd/Ctrl+B collapses the sidebar to its icons. Each item
 * then shows its label as a tooltip.
 *
 * The app's name and the tagline take one line each. A hover shows the full text.
 *
 * The top bar shows only on a phone. It stays at the top while the page scrolls. It holds
 * the trigger that opens the drawer, and the app's logo and name, which link to the home
 * page. A tap on a menu item closes the drawer.
 *
 * An item with a group shows under that group's label, and the groups keep the order of
 * their first items. Items with no group show under no label.
 *
 * The menu is typed against the route tree, so an item pointing at a page the app does
 * not have is a type error rather than a dead link. Sign out ends every session the
 * visitor has in this app, then lands on the login page.
 *
 * An item with a badge shows it as a pill on the right, for example a count of open
 * records. The shell reads no data, so no item has a badge until the app sets one.
 *
 * An item with a visibility shows only to the visitors it admits. Give it the same rule as
 * the page's route, so no one sees a link to a page that refuses them. Hiding the link
 * restricts nothing: the route's own rule does.
 *
 * The theme switch is not a menu item, so a click changes the theme and keeps the menu open.
 */

const APP_TAGLINE = 'Agency OS'

type NavItem = {
  to: NonNullable<LinkProps['to']>
  label: string
  icon: LucideIcon
  badge?: number
  group?: string
  visibility?: PageSettings['visibility']
}

const TEAM_VISIBILITY: PageSettings['visibility'] = {
  userGroupTypes: ['LOGGED_IN_USERS'],
  customGroups: [
    '0f84512f-607a-43ec-af24-58403b0551ba',
    '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    '369b8300-9d6b-4cbd-8173-92ebe829557d',
  ],
}

const NAVIGATION: ReadonlyArray<NavItem> = [
  {
    to: '/',
    label: 'Klanten dashboard',
    icon: LayoutDashboard,
    visibility: TEAM_VISIBILITY,
  },
  {
    to: '/performance',
    label: 'Performance Overview',
    icon: Gauge,
    visibility: TEAM_VISIBILITY,
  },
  {
    to: '/weekly',
    label: 'Client Intelligence',
    icon: CalendarCheck2,
    visibility: TEAM_VISIBILITY,
  },
  {
    to: '/weekupdates',
    label: 'Weekupdates',
    icon: MessageSquareText,
    visibility: TEAM_VISIBILITY,
  },
  {
    to: '/content-scripts',
    label: 'Content & Scripts',
    icon: Clapperboard,
    visibility: TEAM_VISIBILITY,
  },
  {
    to: '/taken',
    label: 'Taken',
    icon: ListChecks,
    visibility: {
      userGroupTypes: ['LOGGED_IN_USERS'],
      customGroups: [
        '0f84512f-607a-43ec-af24-58403b0551ba',
        '0688b0ee-45cd-49ca-933e-62b91fe914a1',
        '369b8300-9d6b-4cbd-8173-92ebe829557d',
      ],
    },
  },
  {
    to: '/klantdashboard',
    label: 'Klantdashboards',
    icon: PanelsTopLeft,
    visibility: TEAM_VISIBILITY,
    group: 'Meer',
  },
  {
    to: '/weekupdate',
    label: 'Weekupdate',
    icon: CalendarRange,
    visibility: TEAM_VISIBILITY,
    group: 'Meer',
  },
  { to: '/vandaag', label: 'Vandaag', icon: Sun, group: 'Meer' },
  {
    to: '/resultaten',
    label: 'Command Center',
    icon: Gauge,
    visibility: {
      userGroupTypes: ['LOGGED_IN_USERS'],
      customGroups: [
        '0f84512f-607a-43ec-af24-58403b0551ba',
        '0688b0ee-45cd-49ca-933e-62b91fe914a1',
        '369b8300-9d6b-4cbd-8173-92ebe829557d',
      ],
    },
    group: 'Meer',
  },
  {
    to: '/klanten',
    label: 'Klanten',
    icon: Users,
    visibility: {
      userGroupTypes: ['LOGGED_IN_USERS'],
      customGroups: [
        '0f84512f-607a-43ec-af24-58403b0551ba',
        '0688b0ee-45cd-49ca-933e-62b91fe914a1',
        '369b8300-9d6b-4cbd-8173-92ebe829557d',
      ],
    },
    group: 'Meer',
  },
  {
    to: '/updates',
    label: 'Klantupdates',
    icon: MessageSquareText,
    visibility: {
      userGroupTypes: ['LOGGED_IN_USERS'],
      customGroups: [
        '0f84512f-607a-43ec-af24-58403b0551ba',
        '0688b0ee-45cd-49ca-933e-62b91fe914a1',
        '369b8300-9d6b-4cbd-8173-92ebe829557d',
      ],
    },
    group: 'Meer',
  },
  {
    to: '/creatives',
    label: 'Creatives',
    icon: Sparkles,
    visibility: {
      userGroupTypes: ['LOGGED_IN_USERS'],
      customGroups: [
        '0f84512f-607a-43ec-af24-58403b0551ba',
        '0688b0ee-45cd-49ca-933e-62b91fe914a1',
        '369b8300-9d6b-4cbd-8173-92ebe829557d',
      ],
    },
    group: 'Meer',
  },
  {
    to: '/funnel',
    label: 'Funnel per maand',
    icon: TrendingUp,
    visibility: {
      userGroupTypes: ['LOGGED_IN_USERS'],
      customGroups: [
        '0f84512f-607a-43ec-af24-58403b0551ba',
        '0688b0ee-45cd-49ca-933e-62b91fe914a1',
        '369b8300-9d6b-4cbd-8173-92ebe829557d',
      ],
    },
    group: 'Meer',
  },
  {
    to: '/content',
    label: 'Scripts (oud overzicht)',
    icon: Clapperboard,
    visibility: {
      userGroupTypes: ['LOGGED_IN_USERS'],
      customGroups: [
        '0f84512f-607a-43ec-af24-58403b0551ba',
        '0688b0ee-45cd-49ca-933e-62b91fe914a1',
        '369b8300-9d6b-4cbd-8173-92ebe829557d',
      ],
    },
    group: 'Meer',
  },
  {
    to: '/logboek',
    label: 'Logboek',
    icon: NotebookPen,
    visibility: {
      userGroupTypes: ['LOGGED_IN_USERS'],
      customGroups: [
        '0f84512f-607a-43ec-af24-58403b0551ba',
        '0688b0ee-45cd-49ca-933e-62b91fe914a1',
        '369b8300-9d6b-4cbd-8173-92ebe829557d',
      ],
    },
    group: 'Meer',
  },
  {
    to: '/kennisbank',
    label: 'Knowledge Hub',
    icon: BookOpen,
    visibility: {
      userGroupTypes: ['LOGGED_IN_USERS'],
      customGroups: [
        '0f84512f-607a-43ec-af24-58403b0551ba',
        '0688b0ee-45cd-49ca-933e-62b91fe914a1',
        '369b8300-9d6b-4cbd-8173-92ebe829557d',
      ],
    },
    group: 'Meer',
  },
  {
    to: '/import',
    label: 'Import',
    icon: Upload,
    visibility: {
      userGroupTypes: ['LOGGED_IN_USERS'],
      customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
    },
    group: 'Meer',
  },
]

const THEMES = [
  { value: 'system', label: 'Match your device', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const

const pageSettings = definePage({
  visibility: { userGroupTypes: ['LOGGED_IN_USERS'] },
})

const signOut = createServerFn({ method: 'POST' }).handler(async () => {
  await auth.signOut()
  throw redirect({ to: '/login', search: { signedOut: true } })
})

export const Route = createFileRoute('/_app')({
  beforeLoad: guardRoute(pageSettings),
  head: pageHead(pageSettings),
  component: AppShell,
})

function AppShell() {
  return (
    <SidebarProvider>
      <NavigationProgress />
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b bg-background px-4 md:hidden">
          <SidebarTrigger className="-ml-1.5" />
          <Link to={APP_HOME} className="min-w-0">
            <AppLogo withName />
          </Link>
        </header>
        <main className="@container/main mx-auto flex w-full max-w-screen-2xl flex-1 flex-col gap-4 p-4 md:p-8">
          <PageOutlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

function AppSidebar() {
  const { pathname } = useLocation()
  const user = useCurrentUser()
  const { setOpenMobile, state } = useSidebar()
  const [moreOpen, setMoreOpen] = useState(false)
  const items = NAVIGATION.filter(
    (item) =>
      item.visibility === undefined ||
      isAuthorized(defineVisibility(item.visibility), { user }),
  )
  // A group whose items are all hidden from this visitor has no entry, so its label is hidden too.
  const groups = new Map<string | undefined, NavItem[]>()
  for (const item of items)
    groups.set(item.group, [...(groups.get(item.group) ?? []), item])

  function matches(to: string): boolean {
    return to === '/'
      ? pathname === '/'
      : pathname === to || pathname.startsWith(`${to}/`)
  }
  // A page under an item is that item's, as a record under its list. When two items match, as a list and
  // its board at `<list>/board`, only the longer one is current.
  const current = items
    .filter((item) => matches(item.to))
    .sort((a, b) => b.to.length - a.to.length)[0]?.to

  function isCurrent(to: string): boolean {
    return to === current
  }
  // A labelled group (Meer) starts collapsed. It opens on a click, or by itself while one of its pages is
  // open; in the icon-only sidebar every item shows, as the label is hidden there.
  function groupOpen(
    group: string | undefined,
    groupItems: NavItem[],
  ): boolean {
    if (group === undefined || state === 'collapsed') return true
    return moreOpen || groupItems.some((item) => item.to === current)
  }

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        {/* The collapse control lives here, not in a bar of its own above the page: on a desktop that bar held one icon. */}
        <div className="flex items-center gap-2.5 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:gap-1">
          {/* The brand links home. The collapse control stays outside the link. Its label keeps a name when the collapsed sidebar hides the text. */}
          <Link
            to={APP_HOME}
            aria-label={APP_NAME}
            title={APP_NAME}
            className="grid min-w-0 flex-1 gap-1 text-sm"
            onClick={() => setOpenMobile(false)}
          >
            <AppLogo surface="sidebar" withName size="lg" />
            <span
              title={APP_TAGLINE}
              className="truncate text-xs text-muted-foreground empty:hidden group-data-[collapsible=icon]:hidden"
            >
              {APP_TAGLINE}
            </span>
          </Link>
          <Tooltip>
            {/* The trigger renders the tooltip's trigger, not the other way round, so it keeps its own data-slot for the theme. */}
            <SidebarTrigger
              className="hidden md:flex"
              render={<TooltipTrigger />}
            />
            <TooltipContent side="right">
              Toggle sidebar (Ctrl or ⌘ + B)
            </TooltipContent>
          </Tooltip>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {[...groups].map(([group, groupItems]) => (
          <SidebarGroup key={group ?? ''}>
            {group !== undefined && (
              <SidebarGroupLabel
                render={
                  <button
                    type="button"
                    aria-expanded={groupOpen(group, groupItems)}
                    onClick={() => setMoreOpen(!groupOpen(group, groupItems))}
                  />
                }
                className="cursor-pointer hover:text-sidebar-foreground"
              >
                {group}
                <ChevronDown
                  className={`ml-auto transition-transform ${groupOpen(group, groupItems) ? 'rotate-180' : ''}`}
                />
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent hidden={!groupOpen(group, groupItems)}>
              <SidebarMenu className="gap-0.5">
                {groupItems.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      isActive={isCurrent(item.to)}
                      tooltip={item.label}
                      render={<Link to={item.to} />}
                      onClick={() => setOpenMobile(false)}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                    {item.badge !== undefined && (
                      <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        {/* On a phone the drawer reaches the screen's bottom edge, where iOS takes the first tap for its own controls. */}
        <div className="pb-[max(0.5rem,env(safe-area-inset-bottom))] md:pb-0">
          <UserMenu />
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

function UserIdentity() {
  const user = useCurrentUser()
  // A visitor with no name shows their email instead, once.
  const fullName = user?.fullName.trim()
  const name = fullName || user?.email || 'Signed in'

  return (
    <>
      <Avatar>
        <AvatarImage src={user?.avatarUrl ?? undefined} alt="" />
        <AvatarFallback>{initials(name)}</AvatarFallback>
      </Avatar>
      <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{name}</span>
        {fullName ? (
          <span className="truncate text-xs text-muted-foreground">
            {user?.email}
          </span>
        ) : null}
      </div>
    </>
  )
}

function UserMenu() {
  const { theme, setTheme } = useTheme()
  const { setOpenMobile } = useSidebar()
  const submitSignOut = useServerFn(signOut)

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
            <UserIdentity />
            <ChevronsUpDown className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="start"
            sideOffset={8}
            className="min-w-56"
          >
            <div className="flex items-center gap-3 px-1.5 py-2">
              <UserIdentity />
            </div>
            <DropdownMenuSeparator />
            {/* The same inset as the menu items below, so the icon and the label line up with theirs. */}
            <div className="flex items-center gap-2 px-1.5 text-sm">
              <Palette className="size-4" />
              Theme
              <Tabs
                value={theme}
                onValueChange={(value) => {
                  const next = THEMES.find((option) => option.value === value)
                  if (next !== undefined) setTheme(next.value)
                }}
                className="ml-auto"
              >
                <TabsList>
                  {THEMES.map((option) => (
                    <Tooltip key={option.value}>
                      <TabsTrigger
                        value={option.value}
                        aria-label={option.label}
                        render={<TooltipTrigger />}
                      >
                        <option.icon />
                      </TabsTrigger>
                      <TooltipContent>{option.label}</TooltipContent>
                    </Tooltip>
                  ))}
                </TabsList>
              </Tabs>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              render={<Link to="/settings" />}
              onClick={() => setOpenMobile(false)}
            >
              <UserCog />
              Your settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void submitSignOut()}>
              <LogOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
