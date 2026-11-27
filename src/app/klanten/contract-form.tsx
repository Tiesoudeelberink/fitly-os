"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button, Field, Input } from "@/components/form";
import { addContractAction, type FormState } from "./actions";

export function ContractForm({ clientId }: { clientId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addContractAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <input type="hidden" name="client_id" value={clientId} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Start" htmlFor="start_date">
          <Input id="start_date" name="start_date" type="date" required />
        </Field>
        <Field label="Einde" hint="Leeg = loopt door" htmlFor="end_date">
          <Input id="end_date" name="end_date" type="date" />
        </Field>
        <Field label="Contractwaarde (€)" htmlFor="contract_value">
          <Input id="contract_value" name="contract_value" inputMode="decimal" />
        </Field>
        <Field label="Adbudget (€)" htmlFor="ad_budget">
          <Input id="ad_budget" name="ad_budget" inputMode="decimal" />
        </Field>
        <Field label="Standaard dealwaarde (€)" hint="Gemiddelde waarde van één klant" htmlFor="standard_deal_value">
          <Input id="standard_deal_value" name="standard_deal_value" inputMode="decimal" />
        </Field>
        <Field label="Garantie" hint="Bijv. omzet ≥ investering" htmlFor="guarantee_type">
          <Input id="guarantee_type" name="guarantee_type" />
        </Field>
        <Field label="Garantiedoel (€)" htmlFor="guarantee_target">
          <Input id="guarantee_target" name="guarantee_target" inputMode="decimal" />
        </Field>
        <Field label="Aanbod" htmlFor="offer">
          <Input id="offer" name="offer" placeholder="Bijv. 12-weken traject" />
        </Field>
      </div>
      {state.error ? <p className="text-sm text-bad">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-good">Contract toegevoegd.</p> : null}
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Opslaan…" : "Contract toevoegen"}
      </Button>
    </form>
  );
}
