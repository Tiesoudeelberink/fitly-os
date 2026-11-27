import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "manager" | "media_buyer" | "sales";
export type Viewer = { userId: string; email: string; name: string | null; role: Role };

export const ROLE_LABEL: Record<Role, string> = {
  manager: "Manager",
  media_buyer: "Media buyer",
  sales: "Sales",
};

/** The signed-in user with their FITLY OS role, or null without a session or profile. */
export async function getViewer(): Promise<Viewer | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("full_name, email, role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data) return null;
  return { userId: user.id, email: data.email, name: data.full_name, role: data.role };
}

/** For pages: the viewer, or a redirect to login / no-access. */
export async function requireViewer(): Promise<Viewer> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const viewer = await getViewer();
  if (!viewer) redirect("/geen-toegang");
  return viewer;
}

export async function requireManager(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (viewer.role !== "manager") throw new Error("Alleen managers mogen dit wijzigen.");
  return viewer;
}
