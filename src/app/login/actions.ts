"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string };

export async function sendLoginLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = z.string().trim().email().safeParse(form.get("email"));
  if (!parsed.success) return { status: "error", message: "Vul een geldig e-mailadres in." };
  const email = parsed.data.toLowerCase();
  // Only invited people (or existing users) get a link; everyone sees the same answer.
  const admin = createAdminClient();
  const [{ data: invite }, { data: profile }] = await Promise.all([
    admin.from("invites").select("email").eq("email", email).maybeSingle(),
    admin.from("profiles").select("email").eq("email", email).maybeSingle(),
  ]);
  if (!invite && !profile) return { status: "sent" };
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback`, shouldCreateUser: true },
  });
  if (error) {
    return { status: "error", message: "Versturen lukte niet. Probeer het over een minuut opnieuw." };
  }
  return { status: "sent" };
}
