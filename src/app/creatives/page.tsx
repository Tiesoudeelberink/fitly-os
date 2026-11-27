import Link from "next/link";
import { Trophy } from "lucide-react";
import { Card, EmptyState, PageHeader, Panel } from "@/components/ui";
import { PeriodFilter } from "@/components/period-filter";
import { CreativeCard, CreativeTabs } from "@/components/creative-card";
import { requireViewer } from "@/lib/auth";
import { TYPE_LABEL, TYPES } from "@/lib/clients";
import { getCreatives, FORMAT_LABEL, type Creative } from "@/lib/creatives";
import { TEST_LEADS, TEST_SPEND } from "@/lib/advice";
import { parsePeriod, periodQuery, todayAmsterdam } from "@/lib/period";
import { cn, formatCount, formatEuro, formatPct } from "@/lib/utils";

const SORTS = {
  klanten: "Meeste klanten",
  kosten: "Laagste kosten per klant",
  dealwaarde: "Hoogste dealwaarde",
  cpl: "Laagste CPL",
  spend: "Meeste spend",
  nieuw: "Nieuwste",
} as const;
type Sort = keyof typeof SORTS;
const PAGE = 24;

/** Hall of Fame: proven creatives, at least 2 clients and above the testing threshold. */
function hallOfFame(list: Creative[]) {
  return list
    .filter((c) => c.tested && (c.r.clients ?? 0) >= 2 && c.costPerClient !== null)
    .sort((a, b) => a.costPerClient! - b.costPerClient! || (b.r.clients ?? 0) - (a.r.clients ?? 0))
    .slice(0, 8);
}

function sortList(list: Creative[], sort: Sort) {
  const v = (x: number | null, fallback: number) => (x === null ? fallback : x);
  return [...list].sort((a, b) => {
    switch (sort) {
      case "kosten": return v(a.costPerClient, Infinity) - v(b.costPerClient, Infinity);
      case "dealwaarde": return v(b.r.dealValue, -1) - v(a.r.dealValue, -1);
      case "cpl": return v(a.cpl, Infinity) - v(b.cpl, Infinity);
      case "spend": return v(b.r.spend, -1) - v(a.r.spend, -1);
      case "nieuw": return (b.started_on ?? "").localeCompare(a.started_on ?? "");
      default: return v(b.r.clients, -1) - v(a.r.clients, -1) || v(b.r.metaLeads, -1) - v(a.r.metaLeads, -1);
    }
  });
}

export default async function CreativesPage({ searchParams }: PageProps<"/creatives">) {
  await requireViewer();
  const sp = await searchParams;
  const period = parsePeriod({ ...sp, periode: typeof sp.periode === "string" ? sp.periode : "lifetime" }, todayAmsterdam());
  const sort = (typeof sp.sort === "string" && sp.sort in SORTS ? sp.sort : "klanten") as Sort;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const [klant, type, format, q, status] = [str("klant"), str("type"), str("format"), str("q").trim().toLowerCase(), str("status")];
  const onlyTested = sp.getest === "1";
  const showAll = sp.alle === "1";

  const all = await getCreatives(period);
  const clients = [...new Map(all.map((c) => [c.client.slug, c.client.name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const filtered = all.filter(
    (c) =>
      (!klant || c.client.slug === klant) &&
      (!type || c.client.type === type) &&
      (!format || (c.format ?? "onbekend") === format) &&
      (!status || (status === "actief" ? c.status === "Actief" : c.status !== "Actief")) &&
      (!onlyTested || c.tested) &&
      (!q || [c.name, c.headline, c.body, c.campaign_name, c.tags.join(" ")].some((t) => (t ?? "").toLowerCase().includes(q))) &&
      ((c.r.spend ?? 0) > 0 || (c.r.leads ?? 0) > 0 || c.status === "Actief"),
  );
  const list = sortList(filtered, sort);
  const fame = hallOfFame(filtered);
  const ranked = filtered.filter((c) => c.tested && c.r.clients !== null).sort((a, b) => (b.r.clients ?? 0) - (a.r.clients ?? 0) || (a.costPerClient ?? Infinity) - (b.costPerClient ?? Infinity));
  const keep = new URLSearchParams(Object.entries({ klant, type, format, q, status, sort, getest: onlyTested ? "1" : "" }).filter(([, v]) => v) as [string, string][]);
  const pq = periodQuery(period);
  const extra = keep.size ? `&${keep}` : "";
  const select = "h-9 rounded-md border border-border bg-card px-3 text-sm";

  return (
    <>
      <PageHeader title="Creatives" description="Alle advertenties van alle klanten, met beeld, tekst en resultaat tot en met klant en dealwaarde. Zo zie je wat werkt en waarom." />
      <CreativeTabs active="bibliotheek" />
      <div className="mb-4"><PeriodFilter period={period} base="/creatives" extra={extra} /></div>
      <form action="/creatives" className="mb-5 flex flex-wrap gap-2">
        <input type="hidden" name="periode" value={period.key} />
        {period.key === "eigen" ? <><input type="hidden" name="van" value={period.since ?? ""} /><input type="hidden" name="tot" value={period.until} /></> : null}
        <select name="klant" defaultValue={klant} aria-label="Klant" className={select}>
          <option value="">Alle klanten</option>
          {clients.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
        </select>
        <select name="type" defaultValue={type} aria-label="Klanttype" className={select}>
          <option value="">Alle klanttypes</option>
          {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
        <select name="format" defaultValue={format} aria-label="Vorm" className={select}>
          <option value="">Alle vormen</option>
          {Object.entries(FORMAT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="status" defaultValue={status} aria-label="Status" className={select}>
          <option value="">Actief en uit</option>
          <option value="actief">Alleen actief</option>
          <option value="uit">Alleen uitgeschakeld</option>
        </select>
        <select name="sort" defaultValue={sort} aria-label="Sorteren" className={select}>
          {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input name="q" defaultValue={q} placeholder="Zoek in tekst of tags…" aria-label="Zoeken" className={cn(select, "w-52")} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="getest" value="1" defaultChecked={onlyTested} /> Alleen getest</label>
        <button type="submit" className="h-9 rounded-md border border-border px-3 text-sm hover:bg-muted">Filter</button>
      </form>

      {fame.length ? (
        <Panel title="Hall of Fame" description={`Bewezen creatives: boven de testdrempel (€${TEST_SPEND} of ${TEST_LEADS} leads) en minstens 2 klanten, op laagste kosten per klant. ${period.label}.`} className="mb-6">
          <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {fame.map((c, i) => (
              <li key={c.id}>
                <Link href={`/creatives/${c.id}?${pq}`} className="flex gap-3 rounded-lg border border-border p-3 hover:bg-muted/50">
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold", i === 0 ? "bg-brand text-brand-foreground" : "bg-muted")}>
                    {i === 0 ? <Trophy className="size-4" aria-hidden /> : i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{c.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{c.client.name}</span>
                    <span className="mt-1 block text-xs tabular-nums">{c.r.clients} klanten · <b>{formatEuro(c.costPerClient)}</b> per klant · {formatEuro(c.r.dealValue)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Panel>
      ) : null}

      {ranked.length ? (
        <Card className="mb-6 overflow-x-auto">
          <div className="px-5 pt-5">
            <h2 className="text-sm font-semibold">Ranking</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Geteste creatives van klanten met GHL-data, op klanten en daarna kosten per klant.</p>
          </div>
          <table className="mt-3 w-full min-w-[900px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-y border-border">
                <th className="px-5 py-2 font-medium">#</th>
                <th className="px-3 py-2 font-medium">Creative</th>
                {["Spend", "Meta-leads", "CPL", "Lead → klant", "Klanten", "Kosten/klant", "Dealwaarde"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {ranked.slice(0, 15).map((c, i) => (
                <tr key={c.id} className="border-b border-border last:border-0">
                  <td className="px-5 py-2.5 tabular-nums text-muted-foreground">{i + 1}</td>
                  <td className="px-3 py-2.5"><Link href={`/creatives/${c.id}?${pq}`} className="font-medium hover:underline">{c.name}</Link><span className="text-xs text-muted-foreground"> · {c.client.name}</span></td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatEuro(c.r.spend)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatCount(c.r.metaLeads)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatEuro(c.cpl)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatPct(c.leadToClient)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatCount(c.r.clients)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{c.r.clients ? formatEuro(c.costPerClient) : "–"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{c.r.clients ? formatEuro(c.r.dealValue) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}

      <p className="mb-3 text-sm text-muted-foreground">
        {showAll || list.length <= PAGE ? `${list.length} creatives` : `${PAGE} van ${list.length} creatives`} · {SORTS[sort].toLowerCase()} · {period.label}
      </p>
      {list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(showAll ? list : list.slice(0, PAGE)).map((c) => <CreativeCard key={c.id} c={c} pq={pq} />)}
        </div>
      ) : (
        <EmptyState title="Geen creatives" reason="Geen advertenties met spend of leads die aan deze filters voldoen." />
      )}
      {!showAll && list.length > PAGE ? (
        <div className="mt-5 flex justify-center">
          <Link href={`/creatives?${pq}${extra}&alle=1`} className="rounded-md border border-border px-4 py-2 text-sm hover:bg-muted">Toon alle {list.length} creatives</Link>
        </div>
      ) : null}
      <p className="mt-4 text-xs text-muted-foreground">
        Bron: Meta (spend, leads, CPL) en GoHighLevel via het Meta-ad-ID (klanten, dealwaarde). N/B = geen GHL-data voor die klant. Klanten tellen bij de advertentie van hun lead.
      </p>
    </>
  );
}
