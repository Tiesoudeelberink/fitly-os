"use client";

import { useActionState } from "react";
import { Button, Field, Input, Select, Textarea } from "@/components/form";
import { STATUSES, STATUS_LABEL, TYPES, TYPE_LABEL, type ClientRow } from "@/lib/clients";
import { createClientAction, updateClientAction, type FormState } from "./actions";

/** Create or edit a client. Without `client` it creates one. */
export function ClientForm({ client }: { client?: ClientRow }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    client ? updateClientAction : createClientAction,
    {},
  );
  return (
    <form action={action} className="space-y-4">
      {client ? <input type="hidden" name="id" value={client.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Naam" htmlFor="name">
          <Input id="name" name="name" required defaultValue={client?.name} />
        </Field>
        <Field label="Plaats" htmlFor="city">
          <Input id="city" name="city" defaultValue={client?.city ?? ""} />
        </Field>
        <Field label="Type" htmlFor="type">
          <Select id="type" name="type" defaultValue={client?.type ?? ""}>
            <option value="">Onbekend</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status" htmlFor="status">
          <Select id="status" name="status" defaultValue={client?.status ?? "onboarding"}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Meta-advertentieaccount-ID" hint="Alleen cijfers, zonder act_" htmlFor="meta_ad_account_id">
          <Input id="meta_ad_account_id" name="meta_ad_account_id" inputMode="numeric" defaultValue={client?.meta_ad_account_id ?? ""} />
        </Field>
        <Field label="GHL-location-ID" htmlFor="ghl_location_id">
          <Input id="ghl_location_id" name="ghl_location_id" defaultValue={client?.ghl_location_id ?? ""} />
        </Field>
        <Field label="Drive-map" htmlFor="drive_folder_url" className="sm:col-span-2">
          <Input id="drive_folder_url" name="drive_folder_url" type="url" placeholder="https://drive.google.com/…" defaultValue={client?.drive_folder_url ?? ""} />
        </Field>
        <Field label="Notities" htmlFor="notes" className="sm:col-span-2">
          <Textarea id="notes" name="notes" defaultValue={client?.notes ?? ""} />
        </Field>
      </div>
      {state.error ? <p className="text-sm text-bad">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-good">Opgeslagen.</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Opslaan…" : client ? "Wijzigingen opslaan" : "Klant aanmaken"}
      </Button>
    </form>
  );
}
