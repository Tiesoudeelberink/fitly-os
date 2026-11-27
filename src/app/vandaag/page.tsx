import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { EmptyState, KpiTile, PageHeader, Panel } from "@/components/ui";
import { TaskList } from "@/components/task-list";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/clients";
import { addDays, parsePeriod, todayAmsterdam } from "@/lib/period";
import { ALERT_ORDER, getCommandCenter } from "@/lib/performance";
import { getTasks } from "@/lib/tasks";
import { weekPeriod } from "@/lib/updates";
import { cn } from "@/lib/utils";

export default async function TodayPage() {
  const viewer = await requireViewer();
  const today = todayAmsterdam();
  const [weekStart, weekEnd] = weekPeriod(today);
  const supabase = await createClient();
  const [summaries, tasks, { data: updates }, { data: shoots }] = await Promise.all([
    getCommandCenter(parsePeriod({ periode: "30d" }, today)),
    getTasks({ status: "open", assignee: viewer.userId }),
    supabase.from("client_updates").select("client_id, status").eq("kind", "week").eq("period_start", weekStart),
    supabase.from("shoot_days").select("id, shoot_date, location, clients(name, slug)").gte("shoot_date", today).lte("shoot_date", addDays(today, 14)).order("shoot_date"),
  ]);
  const active = summaries.filter((s) => s.client.status === "actief" && !s.client.is_demo);
  const alerts = active
    .flatMap((s) => s.alerts.filter((a) => a.level !== "info").map((a) => ({ ...a, client: s.client })))
    .sort((a, b) => ALERT_ORDER[a.level] - ALERT_ORDER[b.level]);
  const high = alerts.filter((a) => a.level === "hoog").length;
  const dueTasks = tasks.filter((t) => t.due_date && t.due_date <= addDays(today, 3));
  const late = tasks.filter((t) => t.due_date && t.due_date < today).length;
  const sent = new Map((updates ?? []).map((u) => [u.client_id, u.status]));
  const missingUpdates = active.filter((s) => sent.get(s.client.id) !== "verstuurd");
  const renewals = active.filter((s) => s.contract?.end_date && s.contract.end_date >= today && s.contract.end_date <= addDays(today, 30));
  const hour = Number(new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", hour: "numeric" }).format(new Date()));
  const greeting = hour < 12 ? "Goedemorgen" : hour < 18 ? "Goedemiddag" : "Goedenavond";
  const firstName = (viewer.name ?? viewer.email).split(" ")[0];

  return (
    <>
      <PageHeader
        title={`${greeting}, ${firstName}`}
        description={new Date(`${today}T12:00:00Z`).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" }) + " · wat er vandaag aandacht vraagt."}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiTile label="Signalen met prioriteit" value={String(high)} caption={`${alerts.length - high} overige signalen`} />
        <KpiTile label="Mijn taken" value={String(tasks.length)} caption={late ? `${late} te laat` : "niets te laat"} />
        <KpiTile label="Weekupdates te versturen" value={String(missingUpdates.length)} caption={`week ${formatDate(weekStart)} – ${formatDate(weekEnd)}`} />
        <KpiTile label="Contracten < 30 dagen" value={String(renewals.length)} caption="verlenging bespreken" />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Panel title="Signalen" description="Uit het Command Center, laatste 30 dagen, actieve klanten.">
            {alerts.length ? (
              <ul className="divide-y divide-border">
                {alerts.slice(0, 10).map((a, i) => (
                  <li key={i} className="flex items-start gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                    <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", a.level === "hoog" ? "text-bad" : "text-warn")} aria-hidden />
                    <span>
                      <Link href={`/command-center/${a.client.slug}`} className="font-medium hover:underline">{a.client.name}</Link>
                      <span className="text-muted-foreground"> · {a.text}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Geen signalen" reason="Alle actieve accounts zien er normaal uit." />
            )}
            {alerts.length > 10 ? <Link href="/command-center" className="mt-3 inline-block text-sm underline-offset-4 hover:underline">Alle {alerts.length} signalen in het Command Center</Link> : null}
          </Panel>
          <Panel title="Mijn taken" description="Te laat, vandaag en de komende 3 dagen.">
            {dueTasks.length ? <TaskList tasks={dueTasks} today={today} viewerId={viewer.userId} isManager={viewer.role === "manager"} /> : <p className="text-sm text-muted-foreground">Niets op korte termijn. <Link href="/taken" className="underline">Alle taken</Link></p>}
          </Panel>
        </div>
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Weekupdates" description={`Vorige week (${formatDate(weekStart)} – ${formatDate(weekEnd)}), nog niet verstuurd.`}>
            {missingUpdates.length ? (
              <ul className="space-y-1.5 text-sm">
                {missingUpdates.map((s) => (
                  <li key={s.client.id} className="flex justify-between gap-2">
                    <Link href={`/updates?klant=${s.client.slug}&soort=week`} className="hover:underline">{s.client.name}</Link>
                    <span className="text-xs text-muted-foreground">{sent.get(s.client.id) === "concept" ? "concept klaar" : "opstellen"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Alle weekupdates zijn verstuurd.</p>
            )}
          </Panel>
          <Panel title="Contracten" description="Lopen binnen 30 dagen af.">
            {renewals.length ? (
              <ul className="space-y-1.5 text-sm">
                {renewals.map((s) => (
                  <li key={s.client.id} className="flex justify-between gap-2">
                    <Link href="/garanties" className="hover:underline">{s.client.name}</Link>
                    <span className="text-xs text-muted-foreground">{formatDate(s.contract!.end_date)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Geen contracten die binnenkort aflopen.</p>
            )}
          </Panel>
          <Panel title="Filmdagen" description="Komende 14 dagen.">
            {(shoots ?? []).length ? (
              <ul className="space-y-1.5 text-sm">
                {(shoots ?? []).map((s) => {
                  const c = s.clients as unknown as { name: string; slug: string } | null;
                  return <li key={s.id}>{formatDate(s.shoot_date)} · {c?.name}{s.location ? ` · ${s.location}` : ""}</li>;
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Geen filmdagen gepland. <Link href="/content" className="underline">Plannen</Link></p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
