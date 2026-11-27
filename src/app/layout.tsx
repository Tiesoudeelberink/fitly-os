import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { AccountBadge } from "@/components/account-badge";

export const metadata: Metadata = {
  title: "FITLY OS",
  description: "Agency Operating System van Fitly Marketing",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nl" className="h-full antialiased">
      <body className="min-h-full">
        {/* The shell reads the current path, which is request data on dynamic routes. */}
        <Suspense fallback={null}>
        <AppShell
          account={
            <Suspense fallback={null}>
              <AccountBadge />
            </Suspense>
          }
        >
          <Suspense
            fallback={<p className="text-sm text-muted-foreground">Laden…</p>}
          >
            {children}
          </Suspense>
        </AppShell>
        </Suspense>
      </body>
    </html>
  );
}
