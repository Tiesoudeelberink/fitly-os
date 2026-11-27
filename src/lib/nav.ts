import {
  Activity, Archive, BookOpen, CalendarCheck, Clapperboard, Gauge, LayoutGrid, ListChecks, MessageSquareText,
  NotebookPen, ShieldCheck, Sun, TrendingUp, Users, UsersRound, BadgeCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; short: string; icon: LucideIcon; managerOnly?: boolean };

/** Only pages that exist and work are listed, grouped by how the team uses them. */
export const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Dagelijks",
    items: [
      { href: "/vandaag", label: "Vandaag", short: "Vandaag", icon: Sun },
      { href: "/command-center", label: "Command Center", short: "Command", icon: Gauge },
      { href: "/taken", label: "Taken", short: "Taken", icon: ListChecks },
      { href: "/updates", label: "Klantupdates", short: "Updates", icon: MessageSquareText },
    ],
  },
  {
    title: "Klanten",
    items: [
      { href: "/klanten", label: "Klanten", short: "Klanten", icon: Users },
      { href: "/garanties", label: "Garanties & contracten", short: "Garanties", icon: BadgeCheck },
      { href: "/sales", label: "Sales & funnel", short: "Sales", icon: TrendingUp },
      { href: "/content", label: "Content & filmdagen", short: "Content", icon: Clapperboard },
      { href: "/logboek", label: "Logboek", short: "Logboek", icon: NotebookPen },
    ],
  },
  {
    title: "Kennis",
    items: [
      { href: "/archief", label: "Performance Archive", short: "Archief", icon: Archive },
      { href: "/kennisbank", label: "Kennisbank", short: "Kennis", icon: BookOpen },
    ],
  },
  {
    title: "Beheer",
    items: [
      { href: "/team", label: "Team", short: "Team", icon: UsersRound, managerOnly: true },
      { href: "/datakwaliteit", label: "Datakwaliteit", short: "Data", icon: ShieldCheck },
      { href: "/", label: "Systeemstatus", short: "Status", icon: Activity },
    ],
  },
];

/** Bottom tab bar on phones: the daily essentials plus "Meer". */
export const MOBILE_TABS: NavItem[] = [
  { href: "/vandaag", label: "Vandaag", short: "Vandaag", icon: Sun },
  { href: "/command-center", label: "Command Center", short: "Command", icon: Gauge },
  { href: "/klanten", label: "Klanten", short: "Klanten", icon: Users },
  { href: "/taken", label: "Taken", short: "Taken", icon: CalendarCheck },
  { href: "/meer", label: "Meer", short: "Meer", icon: LayoutGrid },
];
