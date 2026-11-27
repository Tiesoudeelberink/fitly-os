-- Fixes from the review of phases 2 and 3.

-- 1. A lead that ever reached an intake or a show keeps that, even if it later moves to
--    "niet geïnteresseerd" (GHL only knows the current stage). Set by the sync, never reset.
alter table leads add column if not exists reached_intake boolean not null default false;
alter table leads add column if not exists reached_show boolean not null default false;
update leads set reached_intake = true where stage in ('intake_gepland', 'show', 'klant', 'no_show');
update leads set reached_show = true where stage in ('show', 'klant');

-- 2. Totals per client are computed in the database: the API returns at most 1000 rows, so
--    per-ad or per-lead rows must never be summed in the app.
drop function if exists ad_period_stats(date, date);
create or replace function ad_period_stats(p_since date, p_until date, p_client uuid default null)
returns table (
  ad_id uuid, client_id uuid, spend numeric, impressions bigint, clicks bigint, meta_leads bigint,
  freq_avg numeric, freq_impressions bigint, days integer, first_date date, last_date date, last_spend_date date,
  synced_at timestamptz, has_live boolean
)
language sql stable security invoker set search_path = public as $$
  with s as (
    select distinct on (d.ad_id, d.date) d.*
    from ad_stats_daily d join ads a on a.id = d.ad_id
    where (p_since is null or d.date >= p_since) and d.date <= p_until and (p_client is null or a.client_id = p_client)
    order by d.ad_id, d.date, (d.source = 'live') desc
  )
  select s.ad_id, a.client_id,
    sum(s.spend), sum(s.impressions), sum(s.clicks), sum(s.leads),
    case when sum(s.impressions) filter (where s.frequency is not null) > 0
      then sum(s.frequency * s.impressions) filter (where s.frequency is not null)
           / sum(s.impressions) filter (where s.frequency is not null) end,
    sum(s.impressions) filter (where s.frequency is not null),
    count(*)::int, min(s.date), max(s.date), max(s.date) filter (where s.spend > 0),
    max(s.synced_at), bool_or(s.source = 'live')
  from s join ads a on a.id = s.ad_id
  group by s.ad_id, a.client_id
$$;

create or replace function client_meta_summary(p_since date, p_until date)
returns table (
  client_id uuid, spend numeric, impressions bigint, clicks bigint, meta_leads bigint,
  freq_weighted numeric, freq_impressions bigint, last_spend_date date, high_freq_ads integer
)
language sql stable security invoker set search_path = public as $$
  select client_id, sum(spend), sum(impressions), sum(clicks), sum(meta_leads),
    sum(freq_avg * freq_impressions), sum(freq_impressions), max(last_spend_date),
    count(*) filter (where freq_avg > 3 and spend > 10)::int
  from ad_period_stats(p_since, p_until)
  group by client_id
$$;

drop function if exists lead_period_funnel(date, date);
create or replace function lead_period_funnel(p_since date, p_until date, p_client uuid default null)
returns table (
  client_id uuid, meta_ad_id text, leads bigint, intakes bigint, shows bigint, no_shows bigint,
  clients bigint, deal_value numeric, clients_without_value bigint, open_leads bigint,
  median_days_to_client numeric, synced_at timestamptz
)
language sql stable security invoker set search_path = public as $$
  select l.client_id, l.meta_ad_id,
    count(*),
    count(*) filter (where l.reached_intake),
    count(*) filter (where l.reached_show),
    count(*) filter (where l.stage = 'no_show'),
    count(*) filter (where l.stage = 'klant'),
    sum(l.deal_value) filter (where l.stage = 'klant'),
    count(*) filter (where l.stage = 'klant' and l.deal_value is null),
    count(*) filter (where l.deal = 'open' and l.stage in ('nieuwe_lead', 'follow_up', 'intake_gepland', 'no_show')),
    percentile_cont(0.5) within group (order by (l.client_date - l.lead_date))
      filter (where l.stage = 'klant' and l.client_date is not null and l.lead_date is not null),
    max(l.synced_at)
  from leads l
  where l.lead_date is not null and (p_since is null or l.lead_date >= p_since) and l.lead_date <= p_until
    and (p_client is null or l.client_id = p_client)
  group by l.client_id, l.meta_ad_id
$$;

create or replace function client_lead_summary(p_since date, p_until date)
returns table (
  client_id uuid, leads bigint, attributed_leads bigint, intakes bigint, shows bigint, no_shows bigint,
  clients bigint, attributed_clients bigint, deal_value numeric, clients_without_value bigint,
  open_leads bigint, median_days_to_client numeric
)
language sql stable security invoker set search_path = public as $$
  select l.client_id,
    count(*),
    count(*) filter (where l.meta_ad_id is not null),
    count(*) filter (where l.reached_intake),
    count(*) filter (where l.reached_show),
    count(*) filter (where l.stage = 'no_show'),
    count(*) filter (where l.stage = 'klant'),
    count(*) filter (where l.stage = 'klant' and l.meta_ad_id is not null),
    sum(l.deal_value) filter (where l.stage = 'klant'),
    count(*) filter (where l.stage = 'klant' and l.deal_value is null),
    count(*) filter (where l.deal = 'open' and l.stage in ('nieuwe_lead', 'follow_up', 'intake_gepland', 'no_show')),
    percentile_cont(0.5) within group (order by (l.client_date - l.lead_date))
      filter (where l.stage = 'klant' and l.client_date is not null and l.lead_date is not null)
  from leads l
  where l.lead_date is not null and (p_since is null or l.lead_date >= p_since) and l.lead_date <= p_until
  group by l.client_id
$$;

-- Funnel per lead month for one client, with spend from the daily Meta data (one source, no doubles).
create or replace function client_lead_months(p_client uuid)
returns table (
  month date, leads bigint, intakes bigint, shows bigint, clients bigint, deal_value numeric,
  clients_without_value bigint, spend numeric, spend_days integer
)
language sql stable security invoker set search_path = public as $$
  with l as (
    select date_trunc('month', lead_date)::date as month,
      count(*) as leads,
      count(*) filter (where reached_intake) as intakes,
      count(*) filter (where reached_show) as shows,
      count(*) filter (where stage = 'klant') as clients,
      sum(deal_value) filter (where stage = 'klant') as deal_value,
      count(*) filter (where stage = 'klant' and deal_value is null) as clients_without_value
    from leads where client_id = p_client and lead_date is not null group by 1
  ), s as (
    select date_trunc('month', date)::date as month, sum(spend) as spend, count(distinct date)::int as spend_days
    from client_daily_stats(p_client, null, current_date) group by 1
  )
  select l.month, l.leads, l.intakes, l.shows, l.clients, l.deal_value, l.clients_without_value, s.spend, s.spend_days
  from l left join s on s.month = l.month
  order by l.month
$$;

create or replace function client_active_ads()
returns table (client_id uuid, active_ads bigint)
language sql stable security invoker set search_path = public as $$
  select client_id, count(*) filter (where status = 'Actief') from ads group by client_id
$$;

create or replace function latest_sync_runs()
returns table (client_id uuid, source text, kind text, finished_at timestamptz, range_start date, range_end date)
language sql stable security invoker set search_path = public as $$
  select distinct on (client_id, source) client_id, source, kind, finished_at, range_start, range_end
  from sync_runs where status = 'ok' and client_id is not null
  order by client_id, source, finished_at desc
$$;

-- Per contract: spend and clients (by client date) within the contract period.
drop function if exists contract_spend();
create or replace function contract_results()
returns table (
  contract_id uuid, client_id uuid, spend numeric, spend_days integer, clients bigint,
  deal_value numeric, clients_without_value bigint
)
language sql stable security invoker set search_path = public as $$
  with s as (
    select distinct on (d.ad_id, d.date) d.date, d.spend, a.client_id
    from ad_stats_daily d join ads a on a.id = d.ad_id
    order by d.ad_id, d.date, (d.source = 'live') desc
  )
  select c.id, c.client_id,
    (select sum(s.spend) from s where s.client_id = c.client_id and s.date >= c.start_date and (c.end_date is null or s.date <= c.end_date)),
    (select count(distinct s.date)::int from s where s.client_id = c.client_id and s.date >= c.start_date and (c.end_date is null or s.date <= c.end_date)),
    (select count(*) from leads l where l.client_id = c.client_id and l.stage = 'klant' and l.client_date >= c.start_date and (c.end_date is null or l.client_date <= c.end_date)),
    (select sum(l.deal_value) from leads l where l.client_id = c.client_id and l.stage = 'klant' and l.client_date >= c.start_date and (c.end_date is null or l.client_date <= c.end_date)),
    (select count(*) from leads l where l.client_id = c.client_id and l.stage = 'klant' and l.deal_value is null and l.client_date >= c.start_date and (c.end_date is null or l.client_date <= c.end_date))
  from contracts c
$$;

grant execute on function ad_period_stats(date, date, uuid), client_meta_summary(date, date),
  lead_period_funnel(date, date, uuid), client_lead_summary(date, date), client_lead_months(uuid),
  client_active_ads(), latest_sync_runs(), contract_results() to authenticated, service_role;

-- 3. The logbook is a record: team members add entries under their own name; only managers
--    change or remove them. An entry's ad must belong to the same client.
drop policy if exists "team writes activity_log" on activity_log;
create policy "team adds activity_log" on activity_log for insert
  with check (current_role_name() in ('manager', 'media_buyer') and can_see_client(client_id) and created_by = auth.uid());
create policy "manager edits activity_log" on activity_log for update
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');
create policy "manager deletes activity_log" on activity_log for delete
  using (current_role_name() = 'manager');

create or replace function check_log_ad_client() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.ad_id is not null and not exists (select 1 from ads where id = new.ad_id and client_id = new.client_id) then
    raise exception 'Advertentie hoort niet bij deze klant';
  end if;
  return new;
end $$;
drop trigger if exists activity_log_ad_client on activity_log;
create trigger activity_log_ad_client before insert or update on activity_log
  for each row execute function check_log_ad_client();

-- Tasks: everyone in the team may add and tick off tasks they can see; only the creator or a
-- manager may delete one.
drop policy if exists "team writes tasks" on tasks;
create policy "team adds tasks" on tasks for insert
  with check (current_role_name() is not null and (client_id is null or can_see_client(client_id)) and created_by = auth.uid());
create policy "team updates tasks" on tasks for update
  using (current_role_name() is not null and (client_id is null or can_see_client(client_id)))
  with check (current_role_name() is not null and (client_id is null or can_see_client(client_id)));
create policy "creator or manager deletes tasks" on tasks for delete
  using (created_by = auth.uid() or current_role_name() = 'manager');

-- 4. Team members may see each other's name and role (assignees, log authors).
create policy "team reads profiles" on profiles for select using (current_role_name() is not null);
