import Link from "next/link";
import { Card, EmptyState, PageHeader, Panel, StatusDot } from "@/components/ui";
import { Button, Field, Input, Select } from "@/components/form";
import { UpdateEditor } from "@/components/update-editor";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/clients";
import { todayAmsterdam } from "@/lib/period";
import { draftUpdate, monthPeriod, weekPeriod } from "@/lib/updates";

export default async function UpdatesPage({ searchParams }: PageProps<"/updates">) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const today = todayAmsterdam();
  const kind = sp.soort === "maand" ? "maand" : "week";
  const from = typeof sp.van === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.van) ? sp.van : undefined;
  const [start, end] = kind === "week" ? weekPeriod(today, from) : monthPeriod(today, from);
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, slug, name").in("status", ["actief", "onboarding"]).eq("is_demo", false).order("name");
  const chosen = (clients ?? []).find((c) => c.slug === sp.klant) ?? null;
  const [lastWeekStart] = weekPeriod(today);

  const [{ data: saved }, { data: recent }] = await Promise.all([
    chosen
      ? supabase.from("client_updates").select("body, status, sent_at").eq("client_id", chosen.id).eq("kind", kind).eq("period_start", start).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("client_updates")
      .select("id, client_id, kind, period_start, period_end, status, sent_at, clients(name, slug)")
      .order("period_start", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(60),
  ]);
  const body = chosen ? saved?.body ?? (await draftUpdate(chosen.id, kind, start, end)) : null;
  const weekStatus = new Map(
    (recent ?? []).filter((u) => u.kind === "week" && u.period_start === lastWeekStart).map((u) => [u.client_id, u.status]),
  );

  return (
    <>
      <PageHeader
        title="Klantupdates"
        description="Wekelijkse en maandelijkse updates, opgesteld uit de cijfers, het logboek en de open taken. Jij controleert, kopieert en verstuurt; de app verstuurt zelf niets."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Update opstellen">
            <form className="grid gap-4 sm:grid-cols-4" action="/updates">
              <Field label="Klant" htmlFor="klant" className="sm:col-span-2">
                <Select id="klant" name="klant" defaultValue={chosen?.slug ?? ""} required>
                  <option value="" disabled>Kies een klant…</option>
                  {(clients ?? []).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Soort" htmlFor="soort">
                <Select id="soort" name="soort" defaultValue={kind}>
                  <option value="week">Weekupdate</option>
                  <option value="maand">Maandupdate</option>
                </Select>
              </Field>
              <Field label="Vanaf" hint="Leeg = vorige week/maand" htmlFor="van">
                <Input id="van" name="van" type="date" defaultValue={from ?? ""} />
              </Field>
              <div className="sm:col-span-4"><Button type="submit" variant="secondary">Opstellen</Button></div>
            </form>
          </Panel>
          {chosen && body ? (
            <Panel
              title={`${kind === "week" ? "Weekupdate" : "Maandupdate"} ${chosen.name}`}
              description={`${formatDate(start)} t/m ${formatDate(end)} · ${saved ? (saved.status === "verstuurd" ? `verstuurd op ${new Date(saved.sent_at!).toLocaleDateString("nl-NL")}` : "opgeslagen concept") : "nieuw concept uit de data"}. Cijfers: Meta en GHL; klanten tellen bij de periode waarin de lead binnenkwam.`}
            >
              {viewer.role === "sales" ? (
                <pre className="whitespace-pre-wrap text-sm">{body}</pre>
              ) : (
                <UpdateEditor key={`${chosen.id}-${kind}-${start}`} clientId={chosen.id} kind={kind} start={start} end={end} body={body} />
              )}
            </Panel>
          ) : null}
        </div>
        <div className="space-y-6">
          <Panel title="Weekupdates vorige week" description={`${formatDate(lastWeekStart)} t/m ${formatDate(weekPeriod(today)[1])}`}>
            <ul className="space-y-2">
              {(clients ?? []).map((c) => {
                const st = weekStatus.get(c.id);
                return (
                  <li key={c.id} className="flex items-center justify-between gap-2 text-sm">
                    <Link href={`/updates?klant=${c.slug}&soort=week`} className="hover:underline">{c.name}</Link>
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <StatusDot tone={st === "verstuurd" ? "good" : st === "concept" ? "warn" : "neutral"} />
                      {st === "verstuurd" ? "verstuurd" : st === "concept" ? "concept" : "nog niet"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Eerder opgesteld</h2>
            {recent && recent.length ? (
              <ul className="mt-3 space-y-2 text-sm">
                {recent.slice(0, 12).map((u) => {
                  const c = u.clients as unknown as { name: string; slug: string } | null;
                  return (
                    <li key={u.id}>
                      <Link href={`/updates?klant=${c?.slug}&soort=${u.kind}&van=${u.period_start}`} className="hover:underline">{c?.name}</Link>
                      <span className="text-xs text-muted-foreground"> · {u.kind} {formatDate(u.period_start)} · {u.status}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mt-3"><EmptyState title="Nog geen updates" reason="Opgeslagen concepten en verstuurde updates verschijnen hier." /></div>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
