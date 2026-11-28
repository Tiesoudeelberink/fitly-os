"use client";

import { ActionForm } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/form";
import { addPlanAction } from "@/app/dashboard/actions";

/** Adds an item to the client's 30-day strategy or sets the next test. */
export function PlanForm({ clientId, slug }: { clientId: string; slug: string }) {
  return (
    <ActionForm action={addPlanAction} submit="Vastleggen" className="space-y-3 rounded-lg border border-border p-3">
      <input type="hidden" name="client_id" value={clientId} />
      <input type="hidden" name="slug" value={slug} />
      <Field label="Soort" htmlFor="plan-kind">
        <Select id="plan-kind" name="kind" defaultValue="strategie_30d">
          <option value="strategie_30d">Strategie komende 30 dagen</option>
          <option value="volgende_test">Volgende test</option>
        </Select>
      </Field>
      <Field label="Titel" htmlFor="plan-title">
        <Input id="plan-title" name="title" required minLength={3} placeholder="Bijv. nieuwe hook testen op overgangsklachten" />
      </Field>
      <Field label="Toelichting" htmlFor="plan-details" hint="Waarom, en wanneer is het geslaagd?">
        <Textarea id="plan-details" name="details" rows={2} />
      </Field>
      <Field label="Klaar voor" htmlFor="plan-due">
        <Input id="plan-due" name="due_date" type="date" />
      </Field>
    </ActionForm>
  );
}
