"use client";

import Link from "next/link";
import { cloneElement, isValidElement, useEffect } from "react";
import { ArrowLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The small UI kit of the Client Intelligence pages (ported from the Softr design): buttons, a side
 * sheet, the client tabs and empty states, with the same props the Softr pages used.
 */

const VARIANT = {
  default: "bg-primary text-primary-foreground hover:bg-primary/80",
  outline: "border-border bg-background hover:bg-muted hover:text-foreground",
  secondary: "bg-muted text-foreground hover:bg-muted/80",
  ghost: "hover:bg-accent hover:text-accent-foreground",
  destructive: "bg-destructive/10 text-destructive hover:bg-destructive/20",
  link: "text-foreground underline-offset-4 hover:underline",
} as const;
const SIZE = {
  default: "h-8 gap-1.5 px-2.5",
  xs: "h-6 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
  sm: "h-7 gap-1 px-2.5 text-[0.8rem] [&_svg:not([class*='size-'])]:size-3.5",
  lg: "h-9 gap-1.5 px-2.5",
  icon: "size-8",
  "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
  "icon-sm": "size-7",
  "icon-lg": "size-9",
} as const;

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANT;
  size?: keyof typeof SIZE;
  /** Render as another element (a link), like the Softr button. */
  render?: React.ReactElement<{ className?: string; children?: React.ReactNode }>;
  nativeButton?: boolean;
};

export function Button({ className, variant = "default", size = "default", render, nativeButton: _n, children, ...props }: ButtonProps) {
  void _n;
  const cls = cn(
    "inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    VARIANT[variant], SIZE[size], className,
  );
  if (render && isValidElement(render)) return cloneElement(render, { className: cn(cls, render.props.className), children });
  return <button type="button" className={cls} {...props}>{children}</button>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-muted", className)} />;
}

export function EmptyState({ title, description, className, children }: { title: string; description?: string; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("rounded-xl border border-border bg-card px-6 py-12 text-center", className)}>
      <p className="font-semibold">{title}</p>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      {children ? <div className="mt-4 flex justify-center">{children}</div> : null}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button variant="ghost" size="sm" className="-ml-2" render={<Link href={href} />}>
      <ArrowLeft />
      {children}
    </Button>
  );
}

/** The tabs of one client. Only pages that exist in FITLY OS are links. */
export function ClientTabs({ slug, active }: { slug: string; active: "overzicht" | "weekly" | "content" | "taken" }) {
  const base = "-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap";
  const on = "border-primary font-semibold text-foreground";
  const off = "border-transparent text-muted-foreground hover:text-foreground";
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-border" aria-label="Klant">
      <Link href={`/klantdashboard/${slug}`} className={cn(base, active === "overzicht" ? on : off)}>Overzicht</Link>
      <Link href={`/weekly/${slug}`} className={cn(base, active === "weekly" ? on : off)}>Weekly</Link>
      <Link href={`/content-scripts/${slug}`} className={cn(base, active === "content" ? on : off)}>Content &amp; Scripts</Link>
      <Link href={`/taken`} className={cn(base, active === "taken" ? on : off)}>Taken</Link>
    </nav>
  );
}

/** A side sheet on the right, closed with the cross, Escape or the backdrop. */
export function Sheet({ open, onOpenChange, children }: { open: boolean; onOpenChange: (open: boolean) => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onOpenChange(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label="Sluiten" className="absolute inset-0 bg-black/30" onClick={() => onOpenChange(false)} />
      <div className="pointer-events-none absolute inset-y-0 right-0 flex w-full justify-end [&>*]:pointer-events-auto">
        {children}
        <button type="button" aria-label="Sluiten" onClick={() => onOpenChange(false)} className="absolute top-3 right-3 rounded-md p-1 hover:bg-muted"><X className="size-5" /></button>
      </div>
    </div>
  );
}
export function SheetContent({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div role="dialog" aria-modal="true" data-side="right" className={cn("relative h-full w-full max-w-[520px] overflow-y-auto border-l border-border bg-background shadow-xl", className)}>{children}</div>;
}
export function SheetHeader({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-1 p-4 pr-12">{children}</div>;
}
export function SheetTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-base font-semibold">{children}</h2>;
}

/** 2026-11-27T10:00:00Z as 27-11-2026 10:00, in Amsterdam time. */
export function stamp(v: string | null | undefined): string {
  if (!v) return "–";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "–";
  return new Intl.DateTimeFormat("nl-NL", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Amsterdam" }).format(d);
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn("h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("flex field-sizing-content min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50", className)} {...props} />;
}

export function Switch({ checked, onCheckedChange, disabled, ...props }: { checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean; "aria-label"?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onCheckedChange(!checked)} {...props}
      className={cn("inline-flex h-[18px] w-8 shrink-0 items-center rounded-full border border-transparent transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50", checked ? "bg-primary" : "bg-input")}>
      <span className={cn("block size-4 rounded-full bg-background shadow transition-transform", checked ? "translate-x-[calc(100%-2px)]" : "translate-x-0")} />
    </button>
  );
}

/** A small dropdown for a filter or a picker; the empty string stands for no choice. */
export function OptionSelect({ label, value, options, onChange, allLabel, className }: {
  label: string; value: string | undefined; options: { value: string; label: string }[];
  onChange: (v: string | undefined) => void; allLabel?: string; className?: string;
}) {
  return (
    <select aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)}
      className={cn("h-9 min-w-40 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50", className)}>
      {allLabel !== undefined ? <option value="">{allLabel}</option> : null}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
