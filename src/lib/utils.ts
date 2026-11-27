import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const euro = new Intl.NumberFormat("nl-NL", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

/** Formats a money amount; unknown (null) shows as N/B, never as €0. */
export function formatEuro(value: number | null | undefined): string {
  return value === null || value === undefined ? "N/B" : euro.format(value);
}

/** Formats a count; unknown (null) shows as N/B. */
export function formatCount(value: number | null | undefined): string {
  return value === null || value === undefined
    ? "N/B"
    : value.toLocaleString("nl-NL");
}

/** Formats a ratio (0.123) as a percentage; unknown shows as N/B. */
export function formatPct(value: number | null | undefined): string {
  return value === null || value === undefined
    ? "N/B"
    : `${(value * 100).toLocaleString("nl-NL", { maximumFractionDigits: 1 })}%`;
}
