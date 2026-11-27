"use client";

import { useActionState } from "react";
import { attachReportPdfAction, type AttachState } from "./actions";

export function AttachPdf({ id }: { id: string }) {
  const [state, action, pending] = useActionState<AttachState, FormData>(attachReportPdfAction, {});
  if (state.ok) return <span className="text-xs text-good">PDF toegevoegd.</span>;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input
        name="file"
        type="file"
        accept="application/pdf"
        required
        aria-label="PDF van dit rapport"
        className="text-xs file:mr-2 file:h-7 file:rounded file:border-0 file:bg-muted file:px-2 file:text-xs"
      />
      <button type="submit" disabled={pending} className="h-7 rounded-md border border-border px-2 text-xs hover:bg-muted disabled:opacity-50">
        {pending ? "Uploaden…" : "PDF toevoegen"}
      </button>
      {state.error ? <span className="text-xs text-bad">{state.error}</span> : null}
    </form>
  );
}
