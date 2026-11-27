import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "FITLY OS",
  description: "Agency Operating System van Fitly Marketing",
  icons: { icon: "/brand/fitly-mark.png" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nl" className="h-full antialiased">
      <body className="min-h-full">
        <AppShell>
          <Suspense
            fallback={<p className="text-sm text-muted-foreground">Laden…</p>}
          >
            {children}
          </Suspense>
        </AppShell>
      </body>
    </html>
  );
}
