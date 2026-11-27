"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button, Field, Input, Select } from "@/components/form";
import { METRICS } from "@/lib/archive";
import { savePdfSnapshotAction, type PdfState } from "../actions";

type ClientOption = { id: string; name: string };

export function PdfSnapshot({ clients, defaultClientId }: { clients: ClientOption[]; defaultClientId?: string }) {
  const [state, action, pending] = useActionState<PdfState, FormData>(savePdfSnapshotAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Klant" htmlFor="pdf-client">
          <Select id="pdf-client" name="client_id" defaultValue={defaultClientId ?? clients[0]?.id}>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Periode van" htmlFor="period_start">
          <Input id="period_start" name="period_start" type="date" required />
        </Field>
        <Field label="Periode t/m" htmlFor="period_end">
          <Input id="period_end" name="period_end" type="date" required />
        </Field>
        <Field label="PDF (optioneel, max 4 MB)" htmlFor="file">
          <input id="file" name="file" type="file" accept="application/pdf" className="block w-full text-sm file:mr-3 file:h-9 file:rounded-md file:border-0 file:bg-muted file:px-3 file:text-sm" />
        </Field>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">Cijfers uit het rapport</p>
        <p className="mb-3 text-xs text-muted-foreground">Neem alleen over wat in het rapport staat. Leeg laten = onbekend.</p>
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {METRICS.map((m) => (
            <Field key={m.key} label={m.money ? `${m.label} (€)` : m.label} htmlFor={`m-${m.key}`}>
              <Input id={`m-${m.key}`} name={m.key} inputMode="decimal" />
            </Field>
          ))}
        </div>
      </div>
      {state.error ? <p className="text-sm text-bad">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-good">Rapport opgeslagen in het archief.</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Opslaan…" : "Rapport opslaan"}</Button>
    </form>
  );
}
