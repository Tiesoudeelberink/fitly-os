import { todayAmsterdam } from "@/lib/period";
export const STATUSES = ["onboarding", "actief", "gepauzeerd", "gestopt"] as const;
export type ClientStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<ClientStatus, string> = {
  onboarding: "Onboarding",
  actief: "Actief",
  gepauzeerd: "Gepauzeerd",
  gestopt: "Gestopt",
};
export const STATUS_TONE: Record<ClientStatus, "good" | "warn" | "neutral" | "bad"> = {
  onboarding: "warn",
  actief: "good",
  gepauzeerd: "neutral",
  gestopt: "bad",
};

export const TYPES = ["personal_training", "ems", "gym", "fysio", "pilates", "overig"] as const;
export type ClientType = (typeof TYPES)[number];
export const TYPE_LABEL: Record<ClientType, string> = {
  personal_training: "Personal training",
  ems: "EMS-studio",
  gym: "Sportschool",
  fysio: "Fysiotherapie",
  pilates: "Pilates",
  overig: "Overig",
};

export type Contract = {
  id: string;
  start_date: string;
  end_date: string | null;
  contract_value: number | null;
  ad_budget: number | null;
  standard_deal_value: number | null;
  guarantee_type: string | null;
  guarantee_target: number | null;
  offer: string | null;
  renewal_status?: "nog_niet_besproken" | "in_gesprek" | "verlengd" | "stopt" | null;
};

export type ClientRow = {
  id: string;
  slug: string;
  name: string;
  type: ClientType | null;
  status: ClientStatus;
  city: string | null;
  meta_ad_account_id: string | null;
  ghl_location_id: string | null;
  drive_folder_url: string | null;
  is_demo: boolean;
  notes: string | null;
  contracts: Contract[];
  client_assignments: { profile_id: string; profiles: { full_name: string | null; email: string } | null }[];
};

export const CLIENT_SELECT =
  "id, slug, name, type, status, city, meta_ad_account_id, ghl_location_id, drive_folder_url, is_demo, notes, contracts(*), client_assignments(profile_id, profiles(full_name, email))";

/** The contract that applies today, else the most recent one. */
export function currentContract(contracts: Contract[], today: string = todayAmsterdam()): Contract | null {
  const sorted = [...contracts].sort((a, b) => b.start_date.localeCompare(a.start_date));
  return (
    sorted.find((c) => c.start_date <= today && (c.end_date === null || c.end_date >= today)) ??
    sorted[0] ??
    null
  );
}

/** What is missing for this client to be fully usable in FITLY OS. */
export function dataGaps(c: ClientRow): string[] {
  const gaps: string[] = [];
  if (!c.meta_ad_account_id) gaps.push("Geen Meta-advertentieaccount");
  if (!c.ghl_location_id) gaps.push("Geen GHL-subaccount");
  if (c.contracts.length === 0) gaps.push("Geen contract");
  else if (currentContract(c.contracts)?.guarantee_target == null) gaps.push("Geen garantiedoel");
  if (c.client_assignments.length === 0) gaps.push("Geen media buyer");
  return gaps;
}

export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function formatDate(d: string | null): string {
  if (!d) return "N/B";
  const [y, m, day] = d.split("-");
  return `${Number(day)}-${Number(m)}-${y}`;
}
