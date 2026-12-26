import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";

/**
 * Fitly AI: one structured call to Claude per request. The model only sees the facts we pass in
 * (aggregated Fitly data, no personal data) and must label every insight as proven, a possible
 * explanation or a hypothesis. Nothing is changed in Meta or GHL, and nothing is sent to clients.
 */

export const AI_MODEL = "claude-opus-5-5";

/** Requests per person per day: keeps costs predictable. */
export const AI_DAILY_LIMIT = 25;

export function aiConfigured(): boolean {
  return Boolean((process.env.ANTHROPIC_API_KEY ?? "").trim());
}

export const AiOutput = z.object({
  samenvatting: z.string().describe("Kern in 2-4 zinnen, in gewone taal."),
  inzichten: z.array(
    z.object({
      niveau: z.enum(["bewezen", "mogelijke_verklaring", "hypothese"]),
      tekst: z.string(),
      onderbouwing: z.string().describe("Welke cijfers uit de context dit ondersteunen, met periode."),
    }),
  ),
  acties: z.array(
    z.object({
      tekst: z.string(),
      prioriteit: z.enum(["hoog", "normaal", "laag"]),
      waarom: z.string(),
    }),
  ),
  onderdelen: z.array(z.object({ titel: z.string(), inhoud: z.string() })).describe("Het gevraagde werkstuk: scripts, shotlist, planstappen of het antwoord in delen."),
  ontbrekende_data: z.array(z.string()).describe("Wat je nodig had maar niet in de context stond."),
});
export type AiOutput = z.infer<typeof AiOutput>;

export const AI_KINDS = {
  account_analyse: {
    label: "Accountanalyse",
    task: "Maak een performance-analyse van dit account: wat gaat goed, wat niet, waarom (zover de data dat toont), en concrete aanbevelingen voor de media buyer voor de komende 2 weken. Beoordeel advertenties nooit alleen op CPL: weeg klanten, kosten per klant en open salestrajecten mee.",
  },
  creative_briefing: {
    label: "Creative-briefing en scripts",
    task: "Schrijf een creative-briefing op basis van wat bij deze klant en bij vergelijkbare klanten bewezen werkt. Lever in 'onderdelen' 3 tot 5 scriptconcepten (titel, hook, opbouw, CTA, waarom deze werkt volgens de data). Verzin geen resultaten.",
  },
  filmdag: {
    label: "Filmdag-voorbereiding",
    task: "Bereid een filmdag voor: welke scripts/hooks filmen we (gebaseerd op de beste creatives, learnings en de huidige contentvoorraad), shotlist per video, wat moet de klant regelen, en hoeveel varianten per hook. Lever het draaiboek in 'onderdelen'.",
  },
  verlengingsplan: {
    label: "Verlengingsplan",
    task: "Maak een verlengingsplan voor deze klant: resultaten tot nu toe t.o.v. het garantiedoel, de sterkste argumenten om te verlengen (alleen met cijfers uit de context), risico's die de klant kan noemen en hoe die te adresseren, een voorstel voor de volgende periode en een gespreksopbouw. Lever het plan in 'onderdelen'.",
  },
  salesplan: {
    label: "Salesverbeterplan",
    task: "Analyseer de salesfunnel van deze klant (lead → intake → show → klant, no-shows, open trajecten, conversietijd) en maak een verbeterplan voor de opvolging door de klant. Lever het plan in 'onderdelen' met concrete stappen en wat het zou opleveren als aanname (gemarkeerd als hypothese).",
  },
  vraag: {
    label: "Vraag aan Fitly AI",
    task: "Beantwoord de vraag van het team. Gebruik alleen de context. Zet het antwoord in 'onderdelen' (meestal één onderdeel 'Antwoord').",
  },
} as const;
export type AiKind = keyof typeof AI_KINDS;

const SYSTEM = `Je bent Fitly AI, de interne analist van Fitly Marketing, een bureau voor Meta-advertenties voor fitnessbedrijven (personal training, EMS, sportscholen, fysio, pilates). Je helpt media buyers en managers met analyses en plannen.

Regels:
- Gebruik uitsluitend de feiten in de meegegeven context. Verzin nooit cijfers, resultaten, klantnamen of citaten. Ontbreekt iets, zet het in ontbrekende_data.
- Ontbrekende data (null) is onbekend, niet nul.
- Label elk inzicht: "bewezen" alleen als de cijfers het direct laten zien en de hoeveelheid data voldoende is (testdrempel: minstens €100 spend of 8 leads); "mogelijke_verklaring" voor een redelijke uitleg van een bewezen patroon; "hypothese" voor ideeën die nog getest moeten worden.
- Noem bij cijfers de periode (lifetime, laatste 30 volle dagen) en houd er rekening mee dat recente leads nog klant kunnen worden. Een leadmaand met lopende_maand is nog niet compleet.
- Dealwaarde is geen ontvangen omzet.
- Jij wijzigt niets in Meta of GHL en communiceert niet met klanten; je adviseert het team.
- Schrijf in helder Nederlands, kort en concreet, zonder marketingjargon.`;

export type AiRun = { output: AiOutput; model: string; inputTokens: number; outputTokens: number };

/** Plain-Dutch message for an API error; the technical details stay in the server log. */
function explain(e: unknown): Error {
  if (e instanceof Anthropic.APIError) {
    console.error("Fitly AI:", e.status, e.message);
    if (/credit balance/i.test(e.message)) return new Error("Het Anthropic-tegoed is op. Vul het aan in de Anthropic Console (Plans & Billing) en probeer opnieuw.");
    if (e.status === 401 || e.status === 403) return new Error("De Anthropic API-sleutel is ongeldig of heeft geen toegang. Controleer ANTHROPIC_API_KEY in Vercel.");
    if (e.status === 429) return new Error("Te veel aanvragen of het API-tegoed is op. Probeer het over een paar minuten opnieuw.");
    if (e.status === 529 || (e.status ?? 0) >= 500) return new Error("Anthropic is tijdelijk overbelast. Probeer het over een paar minuten opnieuw.");
    return new Error(`Fitly AI kon de aanvraag niet verwerken (code ${e.status ?? "onbekend"}).`);
  }
  if (e instanceof Anthropic.AnthropicError) {
    console.error("Fitly AI:", e.message);
    return new Error("Fitly AI kon de aanvraag niet afronden (time-out of verbindingsfout). Probeer het opnieuw.");
  }
  return e instanceof Error ? e : new Error(String(e));
}

export async function runAi(kind: AiKind, context: unknown, question?: string): Promise<AiRun> {
  try {
    return await callModel(kind, context, question);
  } catch (e) {
    throw explain(e);
  }
}

// JSON schema only (without the SDK's automatic parse): the stop reason is checked before parsing,
// so a refusal or a cut-off answer gives a clear message instead of a parse error.
const { type: FORMAT_TYPE, schema: FORMAT_SCHEMA } = betaZodOutputFormat(AiOutput);

async function callModel(kind: AiKind, context: unknown, question?: string): Promise<AiRun> {
  if (!aiConfigured()) throw new Error("Fitly AI is niet ingesteld: zet ANTHROPIC_API_KEY in Vercel.");
  // Stay inside Vercel's 300 s limit (page maxDuration): one retry at most, then a clear error.
  const client = new Anthropic({ timeout: 240_000, maxRetries: 1 });
  const response = await client.beta.messages
    .stream({
      model: AI_MODEL,
      max_tokens: 32000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: { effort: "medium", format: { type: FORMAT_TYPE, schema: FORMAT_SCHEMA } },
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: `Opdracht: ${AI_KINDS[kind].task}${question ? `\n\nVraag van het team: ${question}` : ""}\n\nContext (JSON):\n${JSON.stringify(context)}`,
        },
      ],
    })
    .finalMessage();
  if (response.stop_reason === "refusal") throw new Error("Fitly AI weigerde dit verzoek.");
  if (response.stop_reason === "max_tokens" || response.stop_reason === "model_context_window_exceeded")
    throw new Error("Het antwoord werd te lang. Probeer een kleinere of specifiekere vraag.");
  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("Fitly AI gaf geen geldig antwoord terug. Probeer het opnieuw.");
  }
  const parsed = AiOutput.safeParse(json);
  if (!parsed.success) throw new Error("Fitly AI gaf een onvolledig antwoord terug. Probeer het opnieuw.");
  return { output: parsed.data, model: response.model, inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
}
