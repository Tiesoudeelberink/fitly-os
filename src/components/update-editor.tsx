"use client";

import { useActionState } from "react";
import { Button, Textarea } from "@/components/form";
import { CopyButton } from "@/components/copy-button";
import { saveUpdateAction, type ActionState } from "@/app/ops-actions";

/** Edit a drafted update, copy it for WhatsApp and record that it was sent. Nothing is sent from the app. */
export function UpdateEditor({
  clientId, kind, start, end, body,
}: { clientId: string; kind: "week" | "maand"; start: string; end: string; body: string }) {
  const [state, run, pending] = useActionState<ActionState, FormData>(saveUpdateAction, {});
  const hasPlaceholders = body.includes("[");
  return (
    <form action={run} className="space-y-3">
      <input type="hidden" name="client_id" value={clientId} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="period_start" value={start} />
      <input type="hidden" name="period_end" value={end} />
      <Textarea id="update-body" name="body" defaultValue={body} rows={18} className="font-mono text-[13px] leading-relaxed" />
      {hasPlaceholders ? (
        <p className="text-xs text-warn">Vul de stukken tussen [haken] aan of haal ze weg voordat je de update verstuurt.</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton targetId="update-body" />
        <Button type="submit" variant="secondary" name="sent" value="0" disabled={pending}>Concept opslaan</Button>
        <Button type="submit" name="sent" value="1" disabled={pending}>Markeer als verstuurd</Button>
        {state.error ? <p className="text-sm text-bad">{state.error}</p> : null}
        {state.ok ? <p className="text-sm text-good">{state.message}</p> : null}
      </div>
    </form>
  );
}
