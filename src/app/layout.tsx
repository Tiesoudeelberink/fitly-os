import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { AccountBadge } from "@/components/account-badge";
import { getViewer } from "@/lib/auth";

export const metadata: Metadata = {
  title: "FITLY OS",
  description: "Agency Operating System van Fitly Marketing",
  appleWebApp: { capable: true, title: "FITLY OS", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nl" className="h-full antialiased">
      <body className="min-h-full">
        {/* The shell reads the current path, which is request data on dynamic routes. */}
        <Suspense fallback={null}>
        <Shell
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
        </Shell>
        </Suspense>
      </body>
    </html>
  );
}

/** The shell needs the role only to show manager-only menu items. */
async function Shell(props: { children: React.ReactNode; account: React.ReactNode }) {
  const viewer = await getViewer();
  return <AppShell {...props} isManager={viewer?.role === "manager"} />;
}
