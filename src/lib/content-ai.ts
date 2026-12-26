import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_MODEL, aiConfigured } from "@/lib/ai";
import type { ContentClient } from "@/lib/content-scripts";

/**
 * The Creative Intelligence & Script assistant (Betsy) of Content & Scripts: a chat, new scripts, a test
 * plan and a film day proposal. The model only sees this client's content analysis and the team's own
 * records; nothing is saved until a person approves it.
 */

export const CONTENT_SYSTEM = `Je bent de Creative Intelligence & Script-assistent van Fitly Marketing, een marketingbureau voor leadgeneratie voor sportscholen, personal trainers en fitnessstudio's. Je helpt media buyers creatieve advertentieperformance te analyseren, contentstrategie te bepalen en datagedreven videoscripts voor Meta-advertenties te schrijven. Doel: content die afspraken en gewonnen klanten oplevert, niet alleen goedkope leads.

WERKWIJZE: analyseer eerst de klant; bekijk welke hooks, bodies, angles, CTA's, sprekers en aanbiedingen getest zijn; welke creatives echt klanten opleverden (winnaars én verliezers); welke bruikbare content nog ongetest is; welke learnings bewezen zijn; daarna learnings van andere Fitly-klanten (alleen als inspiratie, geen garantie). Onderbouw elke aanbeveling met de gegeven cijfers.

Maak altijd onderscheid tussen bewezen (cijfers boven de testdrempel), aannemelijke verklaring en hypothese. Een hook is niet bewezen als hij maar met één body getest is.
Schrijf niet automatisch nieuwe scripts als bestaande bruikbare content eerst getest kan worden, tenzij er expliciet om nieuwe scripts gevraagd wordt.

REGELS: gebruik uitsluitend de gegeven context; ontbreekt iets, zeg dat het onbekend is (N/B), verzin nooit cijfers, testimonials, klantresultaten, prijzen, aanbiedingen of USP's. Natuurlijk Nederlands, kort en concreet, geschikt voor gesproken video. Geen overdreven marketingtaal, geen onbewezen gezondheidsclaims, geen gegarandeerde resultaten of gewichtsverliesbeloften, spreek kijkers niet aan op gevoelige persoonlijke of gezondheidskenmerken (Meta-advertentieregels). Elk nieuw script is "Nieuw / ongetest" en noemt de winnaar, learning of hypothese waarop het rust. Bij een gecontroleerde test verander je één variabele tegelijk. Geef geen onnodig lange uitleg.`

export const SCRIPT_RULES = `Een script heeft: naam, soort (iteratie op winnaar, nieuwe hook op bestaande body, nieuwe body op bestaande hook, nieuwe CTA, nieuwe angle, nieuwe spreker, volledig nieuw concept of aanpassing voor nieuw aanbod), angle, doelgroep, aanbod (alleen een bestaand aanbod uit de context), doel, onderbouwing (welke winnaar of learning), hypothese, te testen variabele, 3 tot 5 hooks (elk maximaal twee zinnen, spreektaal), één body van ongeveer 25-40 seconden gesproken tekst (herkenbare situatie → probleem of behoefte → wat de studio anders doet → uitleg aanbod → CTA), één CTA, opnametips, advies voor spreker en setting, en eventueel B-roll.`

const nb = (v: unknown) => (v === null || v === undefined || v === "" ? "N/B" : String(v));
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

type Ci = {
  counts?: Record<string, unknown>
  advice?: {
    kind: string
    chance: string
    urgency: string
    why: string[]
    nextAction: string
    changesWhen: string
  }
  tested?: {
    code: string
    verdict: string
    spend: number | null
    leads: number
    intakes: number | null
    clients: number | null
    costPerClient: number | null
    filmDay?: string | null
    hook: string
    body: string
    live: boolean
  }[]
  items?: {
    name: string
    filmDay: string
    av: string
    potential?: string
    why?: string
    kind: string
  }[]
  combos?: { filmDay: string; hook: string; body: string; why: string }[]
  filmDayStats?: {
    name: string
    hooks: number
    bodies: number
    edited: number
    tested: number
    winners: number
    clients: number | null
  }[]
  lastFilmDay?: string | null
}

/** Everything the assistant may know about one client, as compact text. */
export function contextOf(c: ContentClient) {
  let ci: Ci = {};
  try {
    ci = c.content ? (JSON.parse(c.content) as Ci) : {};
  } catch {
    ci = {};
  }
  const lines: string[] = [];
  lines.push(`KLANT: ${c.name} · type studio: ${nb(c.type)}`);
  if (ci.advice)
    lines.push(`CONTENTADVIES (regels): ${ci.advice.kind} · kans ${ci.advice.chance} · urgentie ${ci.advice.urgency}. Waarom: ${ci.advice.why.join(" ")} Volgende actie: ${ci.advice.nextAction}. Verandert als: ${ci.advice.changesWhen}`);
  if (ci.counts) lines.push(`TELLINGEN: ${JSON.stringify(ci.counts)}`);
  lines.push("\nFILMDAGEN:");
  for (const f of c.filmdagen)
    lines.push(`- ${f.name} · ${nb(f.date)} · status ${nb(f.status)} · locatie ${nb(f.location)} · sprekers ${nb(f.speakers)} · aanbod ${nb(f.offer)} · doelgroep ${nb(f.audience)}`);
  for (const s of ci.filmDayStats ?? [])
    lines.push(`  ${s.name}: ${s.hooks} hooks, ${s.bodies} bodies, ${s.edited} gemonteerd, ${s.tested} getest, ${s.winners} winnaars, ${nb(s.clients)} klanten`);
  lines.push("\nGETESTE CREATIVES (totaal looptijd; klanten via Meta-ad-ID van de lead):");
  for (const t of ci.tested ?? [])
    lines.push(`- ${t.code} [${t.verdict}${t.live ? ", live" : ""}] hook ${nb(t.hook)} body ${nb(t.body)} · spend €${nb(t.spend)} · leads ${t.leads} · intakes ${nb(t.intakes)} · klanten ${nb(t.clients)} · €/klant ${nb(t.costPerClient)}`);
  const ready = (ci.items ?? []).filter((i) => i.av === "klaar");
  lines.push(`\nBACKLOG (gemonteerd, ongetest: ${ready.length}):`);
  for (const i of ready.slice(0, 30)) lines.push(`- ${i.name} (${i.filmDay}) · kans ${nb(i.potential)} · ${nb(i.why)}`);
  for (const k of ci.combos ?? []) lines.push(`- mogelijke combinatie ${k.hook} ${k.body} (${k.filmDay}): ${k.why}`);
  lines.push(`Losse hook- en bodyclips (nog te monteren): ${(ci.items ?? []).filter((i) => i.av === "ruw").length}`);
  lines.push("\nSCRIPTS:");
  for (const s of c.scripts.slice(0, 30))
    lines.push(`- ${s.title} [${nb(s.status)}] angle ${nb(s.angle)} · aanbod ${nb(s.offer)} · doelgroep ${nb(s.audience)} · CTA ${nb(s.cta)}\n  ${clip(s.script.replace(/\s+/g, " "), 900)}`);
  lines.push("\nTESTPLAN:");
  for (const t of c.tests.slice(0, 30))
    lines.push(`- ${t.title} [${nb(t.status)}] hypothese: ${nb(t.hypothesis)}${t.outcome ? ` · uitkomst: ${clip(t.outcome, 300)}` : ""}`);
  lines.push("\nLEARNINGS VAN DEZE KLANT:");
  for (const l of c.learnings.slice(0, 40)) lines.push(`- [${nb(l.evidence)}] ${l.title}: ${clip(l.text, 300)}`);
  return lines.join("\n");
}

const ScriptOut = z.object({
  naam: z.string(), soort: z.string(), angle: z.string(), doelgroep: z.string(), aanbod: z.string(), doel: z.string(),
  onderbouwing: z.string(), hypothese: z.string(), variabele: z.string(), hooks: z.array(z.string()), body: z.string(),
  cta: z.string(), opnametips: z.string(), spreker_setting: z.string(), broll: z.string(),
});
export type AiScript = z.infer<typeof ScriptOut>;
const TestOut = z.object({
  week: z.number().int(), titel: z.string(), creative: z.string(),
  variabele: z.enum(["Hook", "Body", "CTA", "Angle", "Aanbod", "Spreker", "Format", "Anders"]),
  hypothese: z.string(), waarom: z.string(), potentie: z.enum(["Hoog", "Midden", "Laag"]), evaluatiecriterium: z.string(),
});
export type AiTest = z.infer<typeof TestOut>;
const FilmdayOut = z.object({
  naam: z.string(), aanleiding: z.string(), doel: z.string(), verdeling: z.string(), aantallen: z.string(), sprekers: z.string(),
  locaties: z.string(), broll: z.string(), props: z.string(), shotlist: z.array(z.string()), testvolgorde: z.array(z.string()),
  concepten: z.array(ScriptOut),
});
export type AiFilmday = z.infer<typeof FilmdayOut>;
export const SCHEMAS = {
  scripts: z.object({ scripts: z.array(ScriptOut) }),
  tests: z.object({ tests: z.array(TestOut) }),
  filmday: FilmdayOut,
};

function explain(e: unknown): Error {
  if (e instanceof Anthropic.APIError) {
    console.error("Script-assistent:", e.status, e.message);
    if (/credit balance/i.test(e.message)) return new Error("Het Anthropic-tegoed is op. Vul het aan in de Anthropic Console (Plans & Billing) en probeer opnieuw.");
    if (e.status === 429) return new Error("Te veel AI-verzoeken op dit moment. Probeer het over een minuut opnieuw.");
    if (e.status === 401 || e.status === 403) return new Error("De Anthropic API-sleutel is ongeldig. Controleer ANTHROPIC_API_KEY in Vercel.");
    if (e.status === 529 || (e.status ?? 0) >= 500) return new Error("De AI is tijdelijk overbelast. Probeer het over een paar minuten opnieuw.");
    return new Error(`De Script-assistent kon de aanvraag niet verwerken (code ${e.status ?? "onbekend"}).`);
  }
  if (e instanceof Anthropic.AnthropicError) return new Error("De Script-assistent kon de aanvraag niet afronden (time-out of verbindingsfout).");
  return e instanceof Error ? e : new Error("De Script-assistent gaf geen antwoord.");
}

type Msg = { role: "user" | "assistant"; content: string };

/** One call to Claude: plain text, or JSON in the given shape. */
export async function askClaude<T extends z.ZodType>(opts: { system: string; messages: Msg[]; maxTokens: number; schema?: T }): Promise<{ text: string; json: z.infer<T> | null }> {
  if (!aiConfigured()) throw new Error("De AI is niet ingesteld: zet ANTHROPIC_API_KEY in Vercel.");
  try {
    const client = new Anthropic({ timeout: 240_000, maxRetries: 1 });
    const format = opts.schema ? betaZodOutputFormat(opts.schema) : null;
    const response = await client.beta.messages
      .stream({
        model: AI_MODEL, max_tokens: opts.maxTokens, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
        thinking: { type: "adaptive" },
        output_config: { effort: "low", ...(format ? { format: { type: format.type, schema: format.schema } } : {}) },
        system: opts.system, messages: opts.messages,
      })
      .finalMessage();
    if (response.stop_reason === "refusal") throw new Error("De Script-assistent weigerde dit verzoek.");
    if (response.stop_reason === "max_tokens") throw new Error("Het antwoord werd te lang. Vraag om minder of kortere onderdelen.");
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    if (!opts.schema) return { text, json: null };
    try {
      const parsed = opts.schema.safeParse(JSON.parse(text));
      return { text, json: parsed.success ? parsed.data : null };
    } catch {
      return { text, json: null };
    }
  } catch (e) {
    throw explain(e);
  }
}
