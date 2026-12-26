"use client";

import {
  duplicateScriptAction, evaluateTestAction, loadScriptVersionsAction, saveFilmdagAction, saveLearningAction, saveScriptAction,
  saveTestAction, setBacklogStatusAction, setScriptStatusAction, setTestStatusAction,
} from "@/app/content-scripts/[slug]/actions";
import { askAssistantAction, proposeFilmdayAction, proposeTestsAction, writeScriptsAction } from "@/app/content-scripts/[slug]/ai-actions";

/**
 * The Content & Scripts pages call the server the way the Softr pages did (`fn({ data })`, throwing on an
 * error); this file maps those calls onto FITLY OS server actions.
 */

function unwrap<T>(r: ({ ok: true } & T) | { ok: false; error: string }): T {
  if (!r.ok) throw new Error(r.error);
  return r;
}
type In<F extends (a: never) => unknown> = Parameters<F>[0];

export const saveFilmdag = async ({ data }: { data: In<typeof saveFilmdagAction> }) => unwrap(await saveFilmdagAction(data));
export const saveScript = async ({ data }: { data: In<typeof saveScriptAction> }) => unwrap(await saveScriptAction(data));
export const setScriptStatus = async ({ data }: { data: In<typeof setScriptStatusAction> }) => unwrap(await setScriptStatusAction(data));
export const duplicateScript = async ({ data }: { data: In<typeof duplicateScriptAction> }) => unwrap(await duplicateScriptAction(data));
export const loadScriptVersions = async ({ data }: { data: { id: string } }) => unwrap(await loadScriptVersionsAction(data)).versions;
export const setBacklogStatus = async ({ data }: { data: In<typeof setBacklogStatusAction> }) => unwrap(await setBacklogStatusAction(data));
export const saveTest = async ({ data }: { data: In<typeof saveTestAction> }) => unwrap(await saveTestAction(data));
export const setTestStatus = async ({ data }: { data: In<typeof setTestStatusAction> }) => unwrap(await setTestStatusAction(data));
export const evaluateTest = async ({ data }: { data: In<typeof evaluateTestAction> }) => unwrap(await evaluateTestAction(data));
export const saveLearning = async ({ data }: { data: In<typeof saveLearningAction> }) => unwrap(await saveLearningAction(data));
export const askAssistant = async ({ data }: { data: In<typeof askAssistantAction> }) => unwrap(await askAssistantAction(data));
export const writeScripts = async ({ data }: { data: In<typeof writeScriptsAction> }) => unwrap(await writeScriptsAction(data));
export const proposeTests = async ({ data }: { data: In<typeof proposeTestsAction> }) => unwrap(await proposeTestsAction(data));
export const proposeFilmday = async ({ data }: { data: In<typeof proposeFilmdayAction> }) => unwrap(await proposeFilmdayAction(data));
export type { AiFilmday, AiScript, AiTest } from "@/lib/content-ai";
export type { BacklogStatusRow, FilmdagRow, LearningRow, ScriptRow, TestRow } from "@/lib/content-scripts";
export { BACKLOG_STATUS, EVIDENCE, FILMDAG_STATUS, SCRIPT_STATUS, TEST_STATUS, TEST_VARIABELE } from "@/app/content-scripts/[slug]/kinds";
