"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/form";
import type { ActionState } from "@/app/ops-actions";

/** A form bound to a server action, with pending state and its result message. */
export function ActionForm({
  action,
  children,
  submit = "Opslaan",
  className,
  reset = true,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submit?: string;
  className?: string;
  reset?: boolean;
}) {
  const [state, run, pending] = useActionState<ActionState, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && reset) ref.current?.reset();
  }, [state, reset]);
  return (
    <form ref={ref} action={run} className={className ?? "space-y-4"}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Bezig…" : submit}</Button>
        {state.error ? <p className="text-sm text-bad">{state.error}</p> : null}
        {state.ok ? <p className="text-sm text-good">{state.message ?? "Opgeslagen."}</p> : null}
      </div>
    </form>
  );
}
