import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { requireViewer, ROLE_LABEL } from "@/lib/auth";
import { NAV_GROUPS } from "@/lib/nav";

/** Phone menu: every page, plus the account and sign-out. */
export default async function MorePage() {
  const viewer = await requireViewer();
  return (
    <>
      <PageHeader title="Menu" />
      <div className="space-y-5">
        {NAV_GROUPS.map((g) => (
          <section key={g.title}>
            <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">{g.title}</h2>
            <Card className="divide-y divide-border">
              {g.items
                .filter((i) => !i.managerOnly || viewer.role === "manager")
                .map((i) => (
                  <Link key={i.href} href={i.href} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-muted">
                    <i.icon className="size-4 text-muted-foreground" aria-hidden /> {i.label}
                  </Link>
                ))}
            </Card>
          </section>
        ))}
        <Card className="flex items-center justify-between px-4 py-3">
          <div>
            <p className="text-sm font-medium">{viewer.name ?? viewer.email}</p>
            <p className="text-xs text-muted-foreground">{ROLE_LABEL[viewer.role]}</p>
          </div>
          <form action="/auth/signout" method="post">
            <button type="submit" className="h-9 rounded-md border border-border px-3 text-sm hover:bg-muted">Uitloggen</button>
          </form>
        </Card>
      </div>
    </>
  );
}
