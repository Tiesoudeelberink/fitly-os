"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { MOBILE_TABS, NAV_GROUPS } from "@/lib/nav";

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
  children,
  account,
  isManager = false,
}: {
  children: React.ReactNode;
  account?: React.ReactNode;
  isManager?: boolean;
}) {
  const pathname = usePathname();
  if (pathname === "/login") return <main className="px-5">{children}</main>;
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.managerOnly || isManager) }));
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-60 shrink-0 bg-sidebar md:block">
      <aside className="sticky top-0 flex h-screen flex-col overflow-y-auto px-3 py-5 text-sidebar-foreground">
        <Link href="/vandaag" className="mb-6 flex items-center gap-2 px-2">
          <Image src="/brand/fitly-wordmark-white-text.png" alt="Fitly" width={137} height={24} priority />
          <span className="rounded bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-brand-foreground">OS</span>
        </Link>
        <nav className="space-y-5">
          {groups.map((g) => (
            <div key={g.title}>
              <p className="mb-1 px-2.5 text-[11px] font-medium uppercase tracking-wider text-sidebar-muted/70">{g.title}</p>
              <div className="space-y-0.5">
                {g.items.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-sidebar-muted transition-colors hover:bg-sidebar-active hover:text-sidebar-foreground",
                        active && "bg-sidebar-active text-sidebar-foreground",
                      )}
                    >
                      <item.icon className={cn("size-4", active && "text-brand")} aria-hidden />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto pt-6">{account}</div>
      </aside>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-2 bg-sidebar px-4 md:hidden">
          <Image src="/brand/fitly-wordmark-white-text.png" alt="Fitly" width={92} height={16} />
          <span className="rounded bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-brand-foreground">OS</span>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-5 pb-24 md:p-8">{children}</main>
        {/* Mobile: app-style tab bar at the bottom. */}
        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-white/10 bg-sidebar pb-[env(safe-area-inset-bottom)] md:hidden">
          {MOBILE_TABS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn("flex flex-col items-center gap-1 py-2.5 text-[11px] text-sidebar-muted", active && "text-sidebar-foreground")}
              >
                <item.icon className={cn("size-5", active && "text-brand")} aria-hidden />
                {item.short}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
