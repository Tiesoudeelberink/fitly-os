"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button, Field, Input, Select, Textarea } from "@/components/form";
import { EVIDENCE, EVIDENCE_LABEL, KINDS, KIND_LABEL } from "@/lib/knowledge";
import { addKnowledgeAction, type KnowledgeState } from "./actions";

export function KnowledgeForm({ clients }: { clients: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<KnowledgeState, FormData>(addKnowledgeAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Soort" htmlFor="kind">
          <Select id="kind" name="kind" defaultValue="learning">
            {KINDS.map((k) => (
              <option key={k} value={k}>{KIND_LABEL[k]}</option>
            ))}
          </Select>
        </Field>
        <Field label="Klant" hint="Leeg = algemeen, voor alle klanten" htmlFor="client_id">
          <Select id="client_id" name="client_id" defaultValue="">
            <option value="">Algemeen</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Bewijs" hint="Verplicht bij een learning" htmlFor="evidence">
          <Select id="evidence" name="evidence" defaultValue="">
            <option value="">—</option>
            {EVIDENCE.map((e) => (
              <option key={e} value={e}>{EVIDENCE_LABEL[e]}</option>
            ))}
          </Select>
        </Field>
        <Field label="Titel" htmlFor="title" className="sm:col-span-3">
          <Input id="title" name="title" required />
        </Field>
        <Field label="Inhoud" hint="Bij een learning: wat zag je, in welke periode, met welke cijfers." htmlFor="body" className="sm:col-span-3">
          <Textarea id="body" name="body" rows={5} />
        </Field>
        <Field label="Link (Drive, video, script)" htmlFor="url" className="sm:col-span-2">
          <Input id="url" name="url" type="url" placeholder="https://…" />
        </Field>
        <Field label="Tags" hint="Komma's ertussen, bijv. hook, aanbod, ems" htmlFor="tags">
          <Input id="tags" name="tags" />
        </Field>
      </div>
      {state.error ? <p className="text-sm text-bad">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-good">Toegevoegd aan de kennisbank.</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Opslaan…" : "Toevoegen"}</Button>
    </form>
  );
}
