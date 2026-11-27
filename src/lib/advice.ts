/**
 * Rule-based decision support per ad. It is a suggestion with its reasons, never an action:
 * FITLY OS changes nothing in Meta. Ads are never judged on CPL alone: clients and cost per
 * client from GHL weigh first, and leads still in the sales process get time to convert.
 */

export type Decision = "behouden" | "monitoren" | "opschalen" | "onderzoeken" | "pauzeren";

export const DECISION_LABEL: Record<Decision, string> = {
  behouden: "Behouden",
  monitoren: "Monitoren",
  opschalen: "Opschalen",
  onderzoeken: "Onderzoeken",
  pauzeren: "Pauzeren overwegen",
};

/** Testing threshold, as in docs/data-definitions.md. */
export const TEST_SPEND = 100;
export const TEST_LEADS = 8;
export const HIGH_FREQUENCY = 3;
export const LOW_CTR = 0.005;

export type AdNumbers = {
  spend: number;
  impressions: number;
  clicks: number | null;
  metaLeads: number;
  frequency: number | null;
  /** GHL cohort for this ad; null when the client has no GHL data. */
  ghl: { leads: number; intakes: number; clients: number; openLeads: number } | null;
};

export type AccountContext = {
  /** Cost per client of the whole account in the same period; null when unknown. */
  costPerClient: number | null;
  /** Meta CPL of the whole account in the same period; null when unknown. */
  cpl: number | null;
};

export type Advice = { decision: Decision; reasons: string[] };

const euro = (n: number) => `€${Math.round(n).toLocaleString("nl-NL")}`;

export function adviseAd(ad: AdNumbers, account: AccountContext): Advice {
  const reasons: string[] = [];
  const ctr = ad.clicks !== null && ad.impressions > 0 ? ad.clicks / ad.impressions : null;
  const flags: string[] = [];
  if (ad.frequency !== null && ad.frequency > HIGH_FREQUENCY) {
    flags.push(`Hoge frequentie (${ad.frequency.toFixed(1)} per dag): kans op creative-moeheid.`);
  }
  if (ctr !== null && ad.impressions >= 2000 && ctr < LOW_CTR) {
    flags.push(`Lage link-CTR (${(ctr * 100).toFixed(2)}%): hook of beeld spreekt weinig aan.`);
  }

  if (ad.spend < TEST_SPEND && ad.metaLeads < TEST_LEADS) {
    return {
      decision: "monitoren",
      reasons: [`Nog onder de testdrempel (${euro(ad.spend)} spend, ${ad.metaLeads} Meta-leads; drempel ${euro(TEST_SPEND)} of ${TEST_LEADS} leads).`, ...flags],
    };
  }

  // Without GHL data only Meta numbers are known: no cost per client, so never scale or pause.
  if (ad.ghl === null) {
    const cpl = ad.metaLeads > 0 ? ad.spend / ad.metaLeads : null;
    reasons.push("Geen GHL-data: kosten per klant onbekend, alleen Meta-leads beoordeeld.");
    if (cpl === null) {
      return { decision: "onderzoeken", reasons: [`${euro(ad.spend)} uitgegeven zonder Meta-leads.`, ...reasons, ...flags] };
    }
    if (account.cpl !== null && cpl >= account.cpl * 2) {
      return { decision: "onderzoeken", reasons: [`CPL ${euro(cpl)} is meer dan 2× het account (${euro(account.cpl)}).`, ...reasons, ...flags] };
    }
    return { decision: flags.length ? "onderzoeken" : "behouden", reasons: [`CPL ${euro(cpl)}${account.cpl !== null ? ` (account ${euro(account.cpl)})` : ""}.`, ...reasons, ...flags] };
  }

  const g = ad.ghl;
  // Tracking first: if Meta sees leads but GHL none, the numbers below cannot be trusted.
  if (ad.metaLeads >= TEST_LEADS && g.leads === 0) {
    return {
      decision: "onderzoeken",
      reasons: [`Meta telt ${ad.metaLeads} leads, GHL 0 met dit ad-ID: controleer de koppeling (UTM/ad-ID).`, ...flags],
    };
  }

  if (g.clients > 0) {
    const cpc = ad.spend / g.clients;
    reasons.push(`${g.clients} ${g.clients === 1 ? "klant" : "klanten"} voor ${euro(cpc)} per klant${account.costPerClient !== null ? ` (account ${euro(account.costPerClient)})` : ""}.`);
    const cheap = account.costPerClient !== null && cpc <= account.costPerClient * 0.8;
    const fresh = ad.frequency === null || ad.frequency <= 2.5;
    if (cheap && fresh && g.clients >= 2) {
      return { decision: "opschalen", reasons: [...reasons, "Duidelijk goedkoper dan het account en de frequentie is nog laag.", ...flags] };
    }
    if (account.costPerClient !== null && cpc >= account.costPerClient * 2) {
      return { decision: "onderzoeken", reasons: [...reasons, "Kosten per klant meer dan 2× het account.", ...flags] };
    }
    return { decision: flags.length ? "onderzoeken" : "behouden", reasons: [...reasons, ...flags] };
  }

  // No clients (yet).
  if (g.leads >= TEST_LEADS && g.intakes === 0) {
    return {
      decision: "onderzoeken",
      reasons: [`${g.leads} leads in GHL maar nog geen intake: kijk naar leadkwaliteit en opvolging.`, ...flags],
    };
  }
  const benchmark = account.costPerClient;
  if (benchmark !== null && ad.spend >= benchmark * 1.5) {
    if (g.openLeads > 0) {
      return {
        decision: "monitoren",
        reasons: [`${euro(ad.spend)} zonder klant (account ${euro(benchmark)} per klant), maar ${g.openLeads} leads zitten nog in het salestraject.`, ...flags],
      };
    }
    return {
      decision: "pauzeren",
      reasons: [`${euro(ad.spend)} uitgegeven zonder klant en zonder open salestrajecten; het account haalt een klant voor ${euro(benchmark)}.`, ...flags],
    };
  }
  return {
    decision: "monitoren",
    reasons: [`Nog geen klant; ${g.leads} leads, ${g.intakes} intakes${g.openLeads ? `, ${g.openLeads} nog open` : ""}.`, ...flags],
  };
}
