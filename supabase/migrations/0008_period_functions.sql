-- Period totals for the Command Center. They run with the caller's rights (security invoker), so
-- row-level security still decides which clients a user sees. Per ad and date one row counts:
-- live data wins over an import, so the same day is never counted twice.

create or replace function ad_period_stats(p_since date, p_until date)
returns table (
  ad_id uuid, client_id uuid, spend numeric, impressions bigint, clicks bigint, meta_leads bigint,
  freq_avg numeric, days integer, first_date date, last_date date, last_spend_date date,
  synced_at timestamptz, has_live boolean
)
language sql stable security invoker set search_path = public as $$
  with s as (
    select distinct on (d.ad_id, d.date) d.*
    from ad_stats_daily d
    where (p_since is null or d.date >= p_since) and d.date <= p_until
    order by d.ad_id, d.date, (d.source = 'live') desc
  )
  select s.ad_id, a.client_id,
    sum(s.spend), sum(s.impressions), sum(s.clicks), sum(s.leads),
    -- Average daily frequency, weighted by impressions (frequency is not additive over days).
    case when sum(s.impressions) filter (where s.frequency is not null) > 0
      then sum(s.frequency * s.impressions) / sum(s.impressions) filter (where s.frequency is not null) end,
    count(*)::int, min(s.date), max(s.date), max(s.date) filter (where s.spend > 0),
    max(s.synced_at), bool_or(s.source = 'live')
  from s join ads a on a.id = s.ad_id
  group by s.ad_id, a.client_id
$$;

-- GHL results per client and Meta ad, as a cohort: leads whose lead date falls in the period,
-- with what has become of them so far.
create or replace function lead_period_funnel(p_since date, p_until date)
returns table (
  client_id uuid, meta_ad_id text, leads bigint, intakes bigint, shows bigint, no_shows bigint,
  clients bigint, deal_value numeric, open_leads bigint, median_days_to_client numeric, synced_at timestamptz
)
language sql stable security invoker set search_path = public as $$
  select l.client_id, l.meta_ad_id,
    count(*),
    count(*) filter (where l.stage in ('intake_gepland', 'show', 'klant', 'no_show')),
    count(*) filter (where l.stage in ('show', 'klant')),
    count(*) filter (where l.stage = 'no_show'),
    count(*) filter (where l.stage = 'klant'),
    coalesce(sum(l.deal_value) filter (where l.stage = 'klant'), 0),
    count(*) filter (where l.deal = 'open' and l.stage in ('nieuwe_lead', 'follow_up', 'intake_gepland', 'no_show')),
    percentile_cont(0.5) within group (order by (l.client_date - l.lead_date))
      filter (where l.stage = 'klant' and l.client_date is not null and l.lead_date is not null),
    max(l.synced_at)
  from leads l
  where l.lead_date is not null and (p_since is null or l.lead_date >= p_since) and l.lead_date <= p_until
  group by l.client_id, l.meta_ad_id
$$;

-- Daily spend and Meta leads for one client (chart).
create or replace function client_daily_stats(p_client uuid, p_since date, p_until date)
returns table (date date, spend numeric, impressions bigint, meta_leads bigint)
language sql stable security invoker set search_path = public as $$
  with s as (
    select distinct on (d.ad_id, d.date) d.*
    from ad_stats_daily d join ads a on a.id = d.ad_id
    where a.client_id = p_client and (p_since is null or d.date >= p_since) and d.date <= p_until
    order by d.ad_id, d.date, (d.source = 'live') desc
  )
  select s.date, sum(s.spend), sum(s.impressions), sum(s.leads) from s group by s.date order by s.date
$$;

-- Spend within each contract period (budget tracking and guarantees).
create or replace function contract_spend()
returns table (contract_id uuid, client_id uuid, spend numeric, first_date date, last_date date)
language sql stable security invoker set search_path = public as $$
  with s as (
    select distinct on (d.ad_id, d.date) d.*, a.client_id
    from ad_stats_daily d join ads a on a.id = d.ad_id
    order by d.ad_id, d.date, (d.source = 'live') desc
  )
  select c.id, c.client_id, sum(s.spend), min(s.date), max(s.date)
  from contracts c join s on s.client_id = c.client_id
    and s.date >= c.start_date and (c.end_date is null or s.date <= c.end_date)
  group by c.id, c.client_id
$$;

grant execute on function ad_period_stats(date, date), lead_period_funnel(date, date),
  client_daily_stats(uuid, date, date), contract_spend() to authenticated, service_role;
