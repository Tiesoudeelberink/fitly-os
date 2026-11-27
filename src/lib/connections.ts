import "server-only";

export type ConnectionState = {
  key: string;
  name: string;
  purpose: string;
  configured: boolean;
  nextStep: string;
};

/**
 * Which external connections this deployment has been given. Only checks that the
 * server-side configuration is present; it never exposes the values.
 */
export function getConnections(): ConnectionState[] {
  const has = (name: string) => (process.env[name] ?? "").trim() !== "";
  return [
    {
      key: "supabase",
      name: "Database (Supabase)",
      purpose: "Klanten, ads, leads, rapporten en kennisbank",
      configured: has("NEXT_PUBLIC_SUPABASE_URL") && has("SUPABASE_SERVICE_ROLE_KEY"),
      nextStep: "Supabase-project aanmaken (EU) en sleutels in de serveromgeving zetten.",
    },
    {
      key: "meta",
      name: "Meta Ads (alleen lezen)",
      purpose: "Spend, impressies, klikken, leads en creatives per ad",
      configured: has("META_ACCESS_TOKEN"),
      nextStep: "Systeemgebruiker met ads_read aanmaken en het token als META_ACCESS_TOKEN in Vercel zetten.",
    },
    {
      key: "ghl",
      name: "GoHighLevel (alleen lezen)",
      purpose: "Leads, stages en dealwaarde, zonder persoonsgegevens",
      configured: has("GHL_AGENCY_TOKEN") || has("GHL_TOKENS"),
      nextStep: "Agency-token (GHL_AGENCY_TOKEN) of per subaccount een token (GHL_TOKENS) in Vercel zetten.",
    },
    {
      key: "cron",
      name: "Dagelijkse sync (Vercel Cron)",
      purpose: "Haalt elke ochtend om 6:00 de Meta- en GHL-cijfers op",
      configured: has("CRON_SECRET"),
      nextStep: "CRON_SECRET (willekeurige lange tekst) in Vercel zetten; de planning staat al in vercel.json.",
    },
  ];
}
