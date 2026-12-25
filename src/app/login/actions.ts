"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string };

export async function sendLoginLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = z.string().trim().email().safeParse(form.get("email"));
  if (!parsed.success) return { status: "error", message: "Vul een geldig e-mailadres in." };
  const email = parsed.data.toLowerCase();
  // Only invited people (or existing users) get a link; everyone sees the same answer.
  const admin = createAdminClient();
  const [inv, prof] = await Promise.all([
    admin.from("invites").select("email").eq("email", email).maybeSingle(),
    admin.from("profiles").select("email").eq("email", email).maybeSingle(),
  ]);
  // Database unreachable (e.g. a paused project): say so instead of pretending a link was sent.
  if (inv.error || prof.error) {
    return { status: "error", message: "De database is niet bereikbaar. Probeer het later opnieuw of neem contact op met Ties." };
  }
  if (!inv.data && !prof.data) return { status: "sent" };
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  // Implicit flow: the link carries the session itself, so it works in any browser or device
  // (a PKCE code only works in the browser that asked for it). /auth/bevestig stores the session.
  const supabase = createPlainClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false } },
  );
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/bevestig`, shouldCreateUser: true },
  });
  if (error) {
    return { status: "error", message: "Versturen lukte niet. Probeer het over een minuut opnieuw." };
  }
  return { status: "sent" };
}
