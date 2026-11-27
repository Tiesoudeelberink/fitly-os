"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon };

/** Only pages that exist and work are listed; later phases add their own items. */
const NAV: NavItem[] = [{ href: "/", label: "Systeemstatus", icon: Activity }];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col bg-sidebar px-3 py-5 text-sidebar-foreground md:flex">
        <Link href="/" className="mb-8 flex items-center gap-2 px-2">
          <Image
            src="/brand/fitly-wordmark-white-text.png"
            alt="Fitly"
            width={137}
            height={24}
            priority
          />
          <span className="rounded bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-brand-foreground">
            OS
          </span>
        </Link>
        <nav className="space-y-0.5">
          {NAV.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-sidebar-muted transition-colors hover:bg-sidebar-active hover:text-sidebar-foreground",
                  active && "bg-sidebar-active text-sidebar-foreground",
                )}
              >
                <item.icon
                  className={cn("size-4", active && "text-brand")}
                  aria-hidden
                />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-2 border-b border-border px-4 md:hidden">
          <Image
            src="/brand/fitly-wordmark-dark-text.png"
            alt="Fitly"
            width={115}
            height={20}
          />
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-5 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
