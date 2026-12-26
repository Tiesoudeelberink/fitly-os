import { createTaskFromAdviceAction, recordDecisionAction } from "./actions";

/** The server actions with the Softr call shape: a failed write throws with its message. */
export async function createTaskFromAdvice(input: Parameters<typeof createTaskFromAdviceAction>[0]) {
  const r = await createTaskFromAdviceAction(input);
  if (r.error) throw new Error(r.error);
  return { id: r.id ?? "", existing: r.existing ?? false };
}
export async function recordDecision(input: Parameters<typeof recordDecisionAction>[0]) {
  const r = await recordDecisionAction(input);
  if (r.error) throw new Error(r.error);
  return { id: r.id ?? "" };
}
