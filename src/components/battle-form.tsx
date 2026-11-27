"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Textarea } from "@/components/form";
import { createBattleAction } from "@/app/creatives/actions";
import type { ActionState } from "@/app/ops-actions";

type Option = { id: string; name: string; client: string; spend: string; tested: boolean };

/** Pick 2–6 creatives (searchable) and a hypothesis; opens the battle after saving. */
export function BattleForm({ options, preselect }: { options: Option[]; preselect?: string }) {
  const [state, run, pending] = useActionState<ActionState, FormData>(createBattleAction, {});
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState<string[]>(preselect ? [preselect] : []);
  const router = useRouter();
  useEffect(() => {
    if (state.ok && state.message) router.push(state.message);
  }, [state, router]);
  const shown = useMemo(() => {
    const n = q.toLowerCase();
    return options.filter((o) => chosen.includes(o.id) || !n || `${o.name} ${o.client}`.toLowerCase().includes(n)).slice(0, 60);
  }, [q, options, chosen]);
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 6 ? c : [...c, id]));
  return (
    <form action={run} className="space-y-4">
      <Field label="Naam" htmlFor="title"><Input id="title" name="title" required placeholder="Bijv. Resultaatgarantie vs. Startersactie" /></Field>
      <Field label="Hypothese" hint="Wat verwacht je en waarom? Dan kun je achteraf zien of het klopte." htmlFor="hypothesis">
        <Textarea id="hypothesis" name="hypothesis" rows={2} />
      </Field>
      <Field label={`Creatives (${chosen.length} van max. 6)`} htmlFor="zoek">
        <Input id="zoek" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Zoek op naam of klant…" />
      </Field>
      <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-md border border-border">
        {shown.map((o) => (
          <li key={o.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted">
              <input type="checkbox" name="ad_ids" value={o.id} checked={chosen.includes(o.id)} onChange={() => toggle(o.id)} />
              <span className="min-w-0 flex-1 truncate">{o.name} <span className="text-muted-foreground">· {o.client}</span></span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{o.spend}{o.tested ? "" : " · onder drempel"}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || chosen.length < 2}>{pending ? "Bezig…" : "Battle starten"}</Button>
        {state.error ? <p className="text-sm text-bad">{state.error}</p> : null}
      </div>
    </form>
  );
}
