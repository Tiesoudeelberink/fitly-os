"use client";

import { adviseFormat, weekFacts, type Doc, type Week } from "@/lib/weekupdate";
import {
  addWeekTaskAction, addWeeklyNoteAction, approveWeekupdateAction, generateWeekupdateAction, loadWeekVersionsAction,
  markDraftSentAction, markWeekupdateSentAction, saveWeekupdateTextAction, type Version as V,
} from "@/app/weekly/[slug]/actions";
import type { TaskProposal } from "@/lib/weekupdate-ai";

/**
 * The Weekly pages call the server the way the Softr pages did (`fn({ data })`, throwing on an error);
 * this file maps those calls onto FITLY OS server actions. The week's facts and format advice are rules
 * in code (lib/weekupdate) and are worked out here from the document the page already has.
 */

export type { TaskProposal };
const LABEL = { concept: "Concept", te_controleren: "Te controleren", goedgekeurd: "Goedgekeurd", verstuurd: "Verstuurd" } as const;
export type Version = Omit<V, "status"> & { status: (typeof LABEL)[keyof typeof LABEL] };

function unwrap<T>(r: ({ ok: true } & T) | { ok: false; error: string }): T {
  if (!r.ok) throw new Error(r.error);
  return r;
}

export async function loadWeekupdateBrief({ data }: { data: { slug: string; week: number; doc: Doc & { dataEnd?: string | null } } }) {
  const weeks = (data.doc.weekly?.weeks ?? []) as Week[];
  const i = weeks.findIndex((x) => x.n === data.week);
  const w = weeks[i];
  if (!w) throw new Error(`Rapportageweek ${data.week} niet gevonden.`);
  const prev = weeks[i - 1] ?? null;
  const r = unwrap(await loadWeekVersionsAction({ slug: data.slug, week: data.week }));
  return {
    week: w.n, since: w.since, until: w.until, complete: w.complete, dataEnd: data.doc.dataEnd ?? null,
    facts: weekFacts(w, prev, data.doc.guarantee ?? null),
    internal: {
      spend: w.spend, leads: w.metaLeads, bookings: w.activity.telBooked + w.activity.locBooked, won: w.activity.won,
      wonFromEarlierWeeks: w.activity.wonFromEarlierWeeks, cohortLeads: w.cohort.leads, cohortClients: w.cohort.clients,
    },
    advice: adviseFormat(w, prev, data.doc),
    versions: r.versions.map((v): Version => ({ ...v, status: LABEL[v.status] })),
    users: r.users.map((u) => ({ id: u.id, email: u.name })),
  };
}

export const generateWeekupdate2 = async ({ data }: { data: Parameters<typeof generateWeekupdateAction>[0] }) => unwrap(await generateWeekupdateAction(data));
export const saveWeekupdateText = async ({ data }: { data: { slug: string; id: string; text: string } }) => unwrap(await saveWeekupdateTextAction(data));
export const approveWeekupdate = async ({ data }: { data: { slug: string; id: string } }) => unwrap(await approveWeekupdateAction(data));
export const markWeekupdateSent = async ({ data }: { data: { slug: string; id: string } }) => unwrap(await markWeekupdateSentAction(data));
export const addWeekTask = async ({ data }: { data: Parameters<typeof addWeekTaskAction>[0] }) => unwrap(await addWeekTaskAction(data));
export const markAsSent = async ({ data }: { data: { slug: string; recordId: string } }) => unwrap(await markDraftSentAction({ slug: data.slug, id: data.recordId }));
export const addWeeklyNote = async ({ data }: { data: Parameters<typeof addWeeklyNoteAction>[0] }) => unwrap(await addWeeklyNoteAction(data));
