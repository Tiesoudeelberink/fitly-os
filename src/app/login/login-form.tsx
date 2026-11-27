"use client";

import { useActionState } from "react";
import { sendLoginLink, type LoginState } from "./actions";
import { Button, Input } from "@/components/form";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendLoginLink, {
    status: "idle",
  });
  if (state.status === "sent") {
    return (
      <p className="text-sm">
        Check je inbox: als dit adres toegang heeft, staat er een inloglink klaar. De link
        werkt één keer.
      </p>
    );
  }
  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm font-medium" htmlFor="email">
        E-mailadres
      </label>
      <Input id="email" name="email" type="email" autoComplete="email" required />
      {state.status === "error" ? <p className="text-sm text-bad">{state.message}</p> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Versturen…" : "Stuur inloglink"}
      </Button>
    </form>
  );
}
