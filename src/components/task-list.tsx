import Link from "next/link";
import { Check, Trash2 } from "lucide-react";
import { deleteTaskAction, toggleTaskAction } from "@/app/ops-actions";
import { formatDate } from "@/lib/clients";
import { PRIORITY_LABEL, type Task } from "@/lib/tasks";
import { cn } from "@/lib/utils";

/** A list of tasks with a done toggle. `today` decides what is overdue. */
export function TaskList({
  tasks, today, showClient = true, viewerId, isManager = false,
}: { tasks: Task[]; today: string; showClient?: boolean; viewerId: string; isManager?: boolean }) {
  return (
    <ul className="divide-y divide-border">
      {tasks.map((t) => {
        const late = t.status === "open" && t.due_date !== null && t.due_date < today;
        return (
          <li key={t.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
            <form action={toggleTaskAction}>
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="done" value={t.status === "open" ? "1" : "0"} />
              <button
                type="submit"
                aria-label={t.status === "open" ? "Markeer als klaar" : "Zet terug op open"}
                className={cn(
                  "mt-0.5 flex size-5 items-center justify-center rounded border transition-colors",
                  t.status === "klaar" ? "border-good bg-good text-white" : "border-border hover:border-foreground",
                )}
              >
                {t.status === "klaar" ? <Check className="size-3.5" aria-hidden /> : null}
              </button>
            </form>
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm", t.status === "klaar" && "text-muted-foreground line-through")}>
                {t.priority === 1 && t.status === "open" ? <span className="mr-1.5 rounded bg-bad/15 px-1.5 py-0.5 text-xs font-medium text-bad">{PRIORITY_LABEL[1]}</span> : null}
                {t.title}
              </p>
              {t.details ? <p className="mt-0.5 text-xs text-muted-foreground">{t.details}</p> : null}
              <p className="mt-0.5 text-xs text-muted-foreground">
                {showClient && t.clients ? (
                  <Link href={`/klanten/${t.clients.slug}`} className="hover:underline">{t.clients.name}</Link>
                ) : showClient ? "Algemeen" : null}
                {t.due_date ? <span className={cn(late && "font-medium text-bad")}>{showClient ? " · " : ""}{late ? "te laat: " : ""}{formatDate(t.due_date)}</span> : null}
                {t.assignee_profile ? ` · ${t.assignee_profile.full_name ?? t.assignee_profile.email}` : ""}
              </p>
            </div>
            {isManager || t.created_by === viewerId ? (
              <form action={deleteTaskAction}>
                <input type="hidden" name="id" value={t.id} />
                <button type="submit" aria-label="Verwijder taak" className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-bad">
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </form>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
