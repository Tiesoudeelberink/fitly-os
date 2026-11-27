"use client";

import { useActionState } from "react";
import { Button } from "@/components/form";
import { syncNowAction, testConnectionsAction, type SyncState, type TestState } from "@/app/status-actions";

/** Manager-only buttons; only rendered when at least one key is configured. */
export function SyncControls() {
  const [test, runTest, testing] = useActionState<TestState>(testConnectionsAction, {});
  const [sync, runSync, syncing] = useActionState<SyncState>(syncNowAction, {});
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <form action={runTest}>
          <Button type="submit" variant="secondary" disabled={testing}>{testing ? "Testen…" : "Koppelingen testen"}</Button>
        </form>
        <form action={runSync}>
          <Button type="submit" disabled={syncing}>{syncing ? "Synchroniseren…" : "Nu synchroniseren"}</Button>
        </form>
      </div>
      {sync.message ? <p className="text-sm text-good">{sync.message}</p> : null}
      {sync.error || test.error ? <p className="text-sm text-bad">{sync.error ?? test.error}</p> : null}
      {test.results ? (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr><th className="py-1 font-medium">Klant</th><th className="py-1 font-medium">Meta</th><th className="py-1 font-medium">GHL</th></tr>
          </thead>
          <tbody>
            {test.results.map((r) => (
              <tr key={r.client} className="border-t border-border">
                <td className="py-1.5 pr-3">{r.client}</td>
                <td className={r.meta.startsWith("ok") ? "py-1.5 pr-3 text-good" : r.meta.startsWith("fout") ? "py-1.5 pr-3 text-bad" : "py-1.5 pr-3 text-muted-foreground"}>{r.meta}</td>
                <td className={r.ghl.startsWith("ok") ? "py-1.5 text-good" : r.ghl.startsWith("fout") ? "py-1.5 text-bad" : "py-1.5 text-muted-foreground"}>{r.ghl}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}
