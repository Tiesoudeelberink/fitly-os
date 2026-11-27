"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button, Field, Input, Select, Textarea } from "@/components/form";
import { addLogAction, type LogState } from "@/app/command-center/actions";

const KIND_LABEL = {
  beslissing: "Beslissing over een advertentie",
  campagnewijziging: "Campagnewijziging (in Meta gedaan)",
  activiteit: "Werkzaamheden",
  klantcontact: "Klantcontact",
} as const;

/** Records what a person did or decided; nothing is changed in Meta or GHL. */
export function LogForm({
  clientId,
  slug,
  today,
  ads = [],
  clients,
  defaultKind = "beslissing",
}: {
  clientId?: string;
  slug?: string;
  today: string;
  ads?: { id: string; name: string; status: string | null }[];
  /** Without a fixed client: choose one. Decisions about an ad are made on the account page. */
  clients?: { id: string; name: string }[];
  defaultKind?: keyof typeof KIND_LABEL;
}) {
  const kinds = Object.entries(KIND_LABEL).filter(([k]) => ads.length > 0 || k !== "beslissing");
  const [state, action, pending] = useActionState<LogState, FormData>(addLogAction, {});
  const [kind, setKind] = useState<string>(defaultKind);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      {clientId ? <input type="hidden" name="client_id" value={clientId} /> : null}
      <input type="hidden" name="slug" value={slug ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        {clients ? (
          <Field label="Klant" htmlFor="client_id" className="sm:col-span-2">
            <Select id="client_id" name="client_id" required defaultValue="">
              <option value="" disabled>Kies een klant…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        ) : null}
        <Field label="Soort" htmlFor="kind">
          <Select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            {kinds.map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
        </Field>
        {ads.length ? <Field label="Advertentie" hint={kind === "beslissing" ? "Verplicht bij een beslissing" : "Optioneel"} htmlFor="ad_id">
          <Select id="ad_id" name="ad_id" required={kind === "beslissing"} defaultValue="">
            <option value="">—</option>
            {ads.map((a) => (
              <option key={a.id} value={a.id}>{a.name}{a.status === "Actief" ? "" : ` (${(a.status ?? "").toLowerCase()})`}</option>
            ))}
          </Select>
        </Field> : null}
        {kind === "beslissing" ? (
          <Field label="Beslissing" htmlFor="decision">
            <Select id="decision" name="decision" required defaultValue="">
              <option value="" disabled>Kies…</option>
              <option value="behouden">Behouden</option>
              <option value="monitoren">Monitoren</option>
              <option value="opschalen">Opschalen</option>
              <option value="onderzoeken">Onderzoeken</option>
              <option value="pauzeren">Pauzeren</option>
            </Select>
          </Field>
        ) : null}
        <Field label="Datum" htmlFor="happened_on">
          <Input id="happened_on" name="happened_on" type="date" defaultValue={today} required />
        </Field>
      </div>
      <Field label="Omschrijving" htmlFor="title">
        <Input id="title" name="title" required placeholder={kind === "campagnewijziging" ? "Bijv. budget CBO van €20 naar €25 per dag" : "Bijv. V2 gepauzeerd: geen klanten na €180"} />
      </Field>
      <Field label="Toelichting" hint="Waarom, en wat verwacht je? Zo kun je later terugkijken of het klopte." htmlFor="details">
        <Textarea id="details" name="details" rows={2} />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Opslaan…" : "Vastleggen"}</Button>
        {state.error ? <p className="text-sm text-bad">{state.error}</p> : null}
        {state.ok ? <p className="text-sm text-good">Vastgelegd.</p> : null}
      </div>
    </form>
  );
}
