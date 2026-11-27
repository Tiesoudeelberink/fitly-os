import { LogOut } from "lucide-react";
import { ROLE_LABEL, getViewer } from "@/lib/auth";

/** The signed-in user and their role, with sign-out, at the bottom of the sidebar. */
export async function AccountBadge() {
  const viewer = await getViewer();
  if (!viewer) return null;
  return (
    <div className="flex items-center justify-between gap-2 border-t border-sidebar-active px-2 pt-4">
      <div className="min-w-0">
        <p className="truncate text-sm">{viewer.name ?? viewer.email}</p>
        <p className="text-xs text-sidebar-muted">{ROLE_LABEL[viewer.role]}</p>
      </div>
      <form action="/auth/signout" method="post">
        <button type="submit" title="Uitloggen" aria-label="Uitloggen" className="rounded-md p-2 text-sidebar-muted hover:bg-sidebar-active hover:text-sidebar-foreground">
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}
