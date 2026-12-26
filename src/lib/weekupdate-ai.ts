import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_MODEL, aiConfigured } from "@/lib/ai";

/**
 * Betsy's writing call for the Weekupdate Generator: one structured request to Claude with the week's
 * context. Only the free parts of the update come back; the numbers are put in by the app.
 */

export const TaskOut = z.object({
  titel: z.string(),
  eigenaar: z.enum(["Fitly", "Klant"]),
  deadline: z.string().nullable(),
  toelichting: z.string(),
});
export type TaskProposal = z.infer<typeof TaskOut>;

export const WriterOut = z.object({
  optimalisaties: z.string(),
  focus: z.string(),
  afsluiting: z.string(),
  extra_resultaten: z.string(),
  taken: z.array(TaskOut),
  afwijkingen: z.array(z.string()),
});
export type WriterOut = z.infer<typeof WriterOut>;

export const WRITER_SYSTEM = `Je bent Betsy, de AI-assistent van Fitly Marketing. Je schrijft de wekelijkse WhatsApp-update van een media buyer aan een fitnessklant (studio-eigenaar, personal trainer of coach). Het moet klinken alsof de media buyer hem zelf schreef: persoonlijk, natuurlijk, kort, in doorlopende alinea's, zonder opsommingstekens of extra tussenkopjes, zonder overdreven marketingtaal. Spreek de klant aan met "jullie".

Je schrijft ALLEEN de vrije delen; kop, begroeting, cijfers en kopjes zet de app zelf. Noem in "optimalisaties" GEEN cijfers (geen spend, leads, CPL, intakes, boekingen, klanten, percentages): die staan al in het resultatenblok. Beschrijf wat afgelopen week is gedaan, wat opviel en wat we komende week doen (of bewust niet aanpassen). Verklaringen zijn observaties of hypotheses ("misschien", "we zien"), geen bewezen oorzaken.

De persoonlijke input van de media buyer is intern: neem de inhoud over in klantvriendelijke woorden, nooit letterlijk interne opmerkingen, twijfels of namen van collega's. Verzin niets wat niet in de data of de input staat (geen campagnes, lanceringen, aanbiedingen of resultaten). Plannen voor komende week (nieuwe content, tests, lanceringen) noem je alleen als de media buyer ze in de input of de notities noemt; het contentadvies en de focuspunten zijn achtergrond, geen toezegging aan de klant.

Focus vanuit jullie: alleen als gevraagd én er een concreet, onderbouwd punt is: maximaal één of twee positief en samenwerkingsgericht geformuleerde actiepunten voor de klant (bijv. leads opnieuw bellen, uitkomsten van intakes bijwerken in de software, intakes vooraf bevestigen). Geen verwijten. Anders leeg laten.

Taken: haal uit de persoonlijke input concrete werkzaamheden met een dag of datum (bijv. "dinsdag nieuwe campagne live", "donderdag resultaten evalueren"); eigenaar "Fitly" voor werk van het bureau, "Klant" voor actiepunten van de klant; deadline als JJJJ-MM-DD als die uit de input en de planweek af te leiden is, anders null. Geen taken verzinnen.

Afwijkingen: als de persoonlijke input iets zegt dat niet klopt met de data (bijv. "veel leads" terwijl het er weinig zijn), noem het kort. Cijfers uit de input gebruik je nooit in plaats van de data.`

const { type: FORMAT_TYPE, schema: FORMAT_SCHEMA } = betaZodOutputFormat(WriterOut);

export async function writeWeekupdate(prompt: string): Promise<WriterOut> {
  if (!aiConfigured()) throw new Error("De AI is niet ingesteld: zet ANTHROPIC_API_KEY in Vercel.");
  try {
    const client = new Anthropic({ timeout: 120_000, maxRetries: 1 });
    const response = await client.beta.messages
      .stream({
        model: AI_MODEL,
        max_tokens: 8000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        thinking: { type: "adaptive" },
        output_config: { effort: "low", format: { type: FORMAT_TYPE, schema: FORMAT_SCHEMA } },
        system: WRITER_SYSTEM,
        messages: [{ role: "user", content: prompt }],
      })
      .finalMessage();
    if (response.stop_reason === "refusal") throw new Error("Betsy weigerde dit verzoek.");
    if (response.stop_reason === "max_tokens") throw new Error("Het antwoord werd te lang. Probeer opnieuw.");
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const parsed = WriterOut.safeParse(JSON.parse(text));
    if (!parsed.success) throw new Error("Betsy gaf geen bruikbaar antwoord. Probeer opnieuw te genereren.");
    return parsed.data;
  } catch (e) {
    if (e instanceof Anthropic.APIError) {
      console.error("Weekupdate AI:", e.status, e.message);
      if (/credit balance/i.test(e.message)) throw new Error("Het Anthropic-tegoed is op. Vul het aan in de Anthropic Console (Plans & Billing) en probeer opnieuw.");
      if (e.status === 429) throw new Error("Te veel AI-verzoeken of het tegoed is op. Probeer het over een minuut opnieuw.");
      if (e.status === 401 || e.status === 403) throw new Error("De Anthropic API-sleutel is ongeldig. Controleer ANTHROPIC_API_KEY in Vercel.");
      if (e.status === 529 || (e.status ?? 0) >= 500) throw new Error("De AI is tijdelijk overbelast. Probeer het over een paar minuten opnieuw.");
      throw new Error(`De AI kon de aanvraag niet verwerken (code ${e.status ?? "onbekend"}: ${e.message.slice(0, 240)}).`);
    }
    if (e instanceof Anthropic.AnthropicError) {
      console.error("Weekupdate AI:", e.message);
      throw new Error("De AI kon de aanvraag niet afronden (time-out of verbindingsfout). Probeer het opnieuw.");
    }
    if (e instanceof SyntaxError) throw new Error("Betsy gaf geen geldig antwoord. Probeer opnieuw te genereren.");
    throw e;
  }
}
