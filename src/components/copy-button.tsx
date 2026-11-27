"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/form";

/** Copies text (e.g. a WhatsApp update) to the clipboard. Sending stays a manual step. */
export function CopyButton({ text, targetId, label = "Kopieer voor WhatsApp" }: { text?: string; targetId?: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={async () => {
        const value = targetId ? (document.getElementById(targetId) as HTMLTextAreaElement | null)?.value ?? "" : text ?? "";
        await navigator.clipboard.writeText(value);
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
    >
      {done ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      {done ? "Gekopieerd" : label}
    </Button>
  );
}
