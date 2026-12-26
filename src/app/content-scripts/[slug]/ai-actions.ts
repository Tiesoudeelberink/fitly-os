"use server";

import { z } from "zod";
import { requireViewer } from "@/lib/auth";
import { loadContentClient } from "@/lib/content-scripts";
import { CONTENT_SYSTEM, SCHEMAS, SCRIPT_RULES, askClaude, contextOf, type AiFilmday, type AiScript, type AiTest } from "@/lib/content-ai";

/** The Script assistant's four requests; nothing is saved until a person approves a result. */

type R<T> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : "Mislukt." });

async function ctx(slug: string) {
  const viewer = await requireViewer();
  if (viewer.role === "sales") throw new Error("Alleen het Fitly-team kan de Script-assistent gebruiken.");
  const c = await loadContentClient(slug);
  if (!c) throw new Error("Klant niet gevonden.");
  return contextOf(c);
}

export async function askAssistantAction(raw: { slug: string; question: string; history: { role: "user" | "assistant"; content: string }[] }): Promise<R<{ text: string }>> {
  try {
    const data = z.object({
      slug: z.string().min(1), question: z.string().trim().min(1).max(2000),
      history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(12000) })).max(12),
    }).parse(raw);
    const text = await ctx(data.slug);
    const r = await askClaude({
      system: `${CONTENT_SYSTEM}\n\n${SCRIPT_RULES}\n\nBij de vraag of nieuwe content nodig is: geef één primair advies (eerst backlog testen, nieuwe filmdag plannen, filmdag voorbereiden, voldoende content of onvoldoende data) met kansinschatting, urgentie, korte onderbouwing, eerstvolgende actie en wanneer het advies verandert. Antwoord in platte tekst met korte kopjes en opsommingen; geen tabellen.\n\nCONTEXT VAN DE KLANT:\n${text}`,
      messages: [...data.history, { role: "user", content: data.question }],
      maxTokens: 8000,
    });
    if (!r.text.trim()) throw new Error("De Script-assistent gaf een leeg antwoord. Probeer het opnieuw of stel de vraag korter.");
    return { ok: true, text: r.text };
  } catch (e) {
    return fail(e);
  }
}

export async function writeScriptsAction(raw: { slug: string; request: string; count: number }): Promise<R<{ scripts: AiScript[]; text: string | null }>> {
  try {
    const data = z.object({ slug: z.string().min(1), request: z.string().trim().min(1).max(2000), count: z.number().int().min(1).max(3) }).parse(raw);
    const text = await ctx(data.slug);
    const r = await askClaude({
      system: `${CONTENT_SYSTEM}\n\n${SCRIPT_RULES}\n\nCONTEXT VAN DE KLANT:\n${text}`,
      messages: [{ role: "user", content: `Schrijf ${data.count} script(s). Verzoek: ${data.request}\nElk script is nieuw en ongetest; 3 tot 5 hooks per script.` }],
      maxTokens: 12000, schema: SCHEMAS.scripts,
    });
    return r.json ? { ok: true, scripts: r.json.scripts.slice(0, data.count), text: null } : { ok: true, scripts: [], text: r.text };
  } catch (e) {
    return fail(e);
  }
}

export async function proposeTestsAction(raw: { slug: string }): Promise<R<{ tests: AiTest[]; text: string | null }>> {
  try {
    const data = z.object({ slug: z.string().min(1) }).parse(raw);
    const text = await ctx(data.slug);
    const r = await askClaude({
      system: `${CONTENT_SYSTEM}\n\nCONTEXT VAN DE KLANT:\n${text}`,
      messages: [{ role: "user", content: "Stel een contenttestplan op voor de komende 3 tot 4 weken: 3 tot 6 tests (week 1 tot 4). Gebruik eerst bestaande ongeteste content en varianten op winnaars, één variabele per test; sla tests over die al in het testplan staan. Week 4 mag evaluatie zijn (bepaal of een filmdag nodig is). Potentie is een inschatting." }],
      maxTokens: 8000, schema: SCHEMAS.tests,
    });
    return r.json ? { ok: true, tests: r.json.tests, text: null } : { ok: true, tests: [], text: r.text };
  } catch (e) {
    return fail(e);
  }
}

export async function proposeFilmdayAction(raw: { slug: string; wish: string }): Promise<R<{ proposal: AiFilmday | null; text: string | null }>> {
  try {
    const data = z.object({ slug: z.string().min(1), wish: z.string().max(1000) }).parse(raw);
    const text = await ctx(data.slug);
    const r = await askClaude({
      system: `${CONTENT_SYSTEM}\n\n${SCRIPT_RULES}\n\nCONTEXT VAN DE KLANT:\n${text}`,
      messages: [{ role: "user", content: `Maak een concreet filmdagvoorstel. ${data.wish ? `Wens van de media buyer: ${data.wish}. ` : ""}Maak onderscheid tussen doorbouwen op bewezen winnaars, nieuwe varianten op bestaande learnings en volledig nieuwe experimenten, met een verdeling die past bij de data van deze klant (geen vaste verdeling). Geef: naam, aanleiding, doel, verdeling, aantallen (angles, hooks, bodies, CTA's, verwachte gemonteerde varianten), sprekers, locaties, B-roll, props, shotlist, aanbevolen testvolgorde en 2 tot 4 concepten als script. Gebruik alleen sprekers, locaties en aanbod die in de context staan; anders "N/B, vast te stellen".` }],
      maxTokens: 16000, schema: SCHEMAS.filmday,
    });
    return { ok: true, proposal: r.json, text: r.json ? null : r.text };
  } catch (e) {
    return fail(e);
  }
}
