-- Phase 4: Creative & Agency Intelligence.

-- Creative details per ad (from Meta's creative and ad set).
alter table ads add column if not exists creative_id text;
alter table ads add column if not exists object_type text;
alter table ads add column if not exists cta_type text;
alter table ads add column if not exists link_url text;
alter table ads add column if not exists adset_id text;
alter table ads add column if not exists destination_type text;
alter table ads add column if not exists optimization_goal text;
alter table ads add column if not exists text_variants integer;
alter table ads add column if not exists tags text[] not null default '{}';
alter table ads add column if not exists creative_synced_at timestamptz;
create index if not exists ads_tags on ads using gin (tags);

-- Audience and placement per ad over a period (Meta breakdowns), one row per combination.
create table ad_breakdowns (
  ad_id uuid not null references ads(id) on delete cascade,
  dimension text not null check (dimension in ('leeftijd_geslacht', 'plaatsing')),
  key1 text not null, -- age, or publisher platform
  key2 text not null, -- gender, or position
  period_start date not null,
  period_end date not null,
  spend numeric(12,2),
  impressions integer,
  leads integer,
  synced_at timestamptz not null default now(),
  primary key (ad_id, dimension, key1, key2, period_start, period_end)
);
alter table ad_breakdowns enable row level security;
create policy "read breakdowns" on ad_breakdowns for select
  using (exists (select 1 from ads where ads.id = ad_id and can_see_client(ads.client_id)));
create policy "manager writes breakdowns" on ad_breakdowns for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');

-- Creative Battles: a saved comparison of ads with a hypothesis and a conclusion.
create table creative_battles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  hypothesis text,
  ad_ids uuid[] not null check (cardinality(ad_ids) between 2 and 6),
  conclusion text,
  evidence evidence_level,
  created_by uuid references profiles(user_id) on delete set null,
  created_at timestamptz not null default now()
);
alter table creative_battles enable row level security;
-- Visible only to someone who may see every ad in it.
create or replace function can_see_ads(ids uuid[]) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from ads where id = any(ids) and not can_see_client(client_id))
    and (select count(*) from ads where id = any(ids)) = cardinality(ids)
$$;
create policy "read battles" on creative_battles for select using (can_see_ads(ad_ids));
create policy "team adds battles" on creative_battles for insert
  with check (current_role_name() in ('manager', 'media_buyer') and can_see_ads(ad_ids) and created_by = auth.uid());
create policy "team edits battles" on creative_battles for update
  using (current_role_name() = 'manager' or created_by = auth.uid())
  with check (current_role_name() = 'manager' or created_by = auth.uid());
create policy "manager deletes battles" on creative_battles for delete using (current_role_name() = 'manager');

-- Script Testing Matrix: scripts are content items with a script text; the stage comes from the
-- content status and, once live, from the linked ad's results.
alter table content_items add column if not exists script text;
alter table content_items add column if not exists hook text;
alter table content_items add column if not exists angle text;

-- Performance per ad over a period, Meta and GHL together (one row per ad, paged by the app).
create or replace function creative_performance(p_since date, p_until date)
returns table (
  ad_id uuid, client_id uuid, spend numeric, impressions bigint, clicks bigint, meta_leads bigint,
  freq_avg numeric, first_date date, last_spend_date date,
  leads bigint, intakes bigint, shows bigint, clients bigint, deal_value numeric, clients_without_value bigint, open_leads bigint
)
language sql stable security invoker set search_path = public as $$
  select a.id, a.client_id, s.spend, s.impressions, s.clicks, s.meta_leads, s.freq_avg, s.first_date, s.last_spend_date,
    f.leads, f.intakes, f.shows, f.clients, f.deal_value, f.clients_without_value, f.open_leads
  from ads a
  left join ad_period_stats(p_since, p_until) s on s.ad_id = a.id
  left join lead_period_funnel(p_since, p_until) f on f.client_id = a.client_id and f.meta_ad_id = a.meta_ad_id
  where s.ad_id is not null or f.leads is not null
  order by a.id
$$;

-- Agency benchmarks per client type, and months 1–3 versus later per client.
create or replace function client_daily_stats_all(p_since date, p_until date)
returns table (client_id uuid, date date, spend numeric, meta_leads bigint)
language sql stable security invoker set search_path = public as $$
  with s as (
    select distinct on (d.ad_id, d.date) d.*, a.client_id
    from ad_stats_daily d join ads a on a.id = d.ad_id
    where (p_since is null or d.date >= p_since) and d.date <= p_until
    order by d.ad_id, d.date, (d.source = 'live') desc
  )
  select client_id, date, sum(spend), sum(leads) from s group by client_id, date
$$;

create or replace function client_month_index(p_since date, p_until date)
returns table (client_id uuid, first_spend date, month_no integer, spend numeric, meta_leads bigint)
language sql stable security invoker set search_path = public as $$
  with d as (select * from client_daily_stats_all(p_since, p_until)),
  f as (select client_id, min(date) filter (where spend > 0) as first_spend from d group by client_id)
  select d.client_id, f.first_spend,
    ((extract(year from age(d.date, f.first_spend)) * 12 + extract(month from age(d.date, f.first_spend)))::int + 1),
    sum(d.spend), sum(d.meta_leads)
  from d join f on f.client_id = d.client_id
  where f.first_spend is not null and d.date >= f.first_spend
  group by 1, 2, 3
$$;

-- Searchable Knowledge Hub over learnings, scripts, creatives and the logbook.
create or replace function search_knowledge(p_query text)
returns table (kind text, id uuid, client_id uuid, title text, snippet text, rank real, created date)
language sql stable security invoker set search_path = public as $$
  with q as (select websearch_to_tsquery('dutch', p_query) as tsq)
  select * from (
    select 'kennis'::text, k.id, k.client_id, k.title,
      ts_headline('dutch', coalesce(k.body, ''), q.tsq, 'MaxWords=30, MinWords=12'),
      ts_rank(to_tsvector('dutch', k.title || ' ' || coalesce(k.body, '') || ' ' || array_to_string(k.tags, ' ')), q.tsq),
      k.created_at::date
    from knowledge_items k, q
    where to_tsvector('dutch', k.title || ' ' || coalesce(k.body, '') || ' ' || array_to_string(k.tags, ' ')) @@ q.tsq
    union all
    select 'creative', a.id, a.client_id, coalesce(nullif(a.headline, ''), a.name),
      ts_headline('dutch', coalesce(a.body, ''), q.tsq, 'MaxWords=30, MinWords=12'),
      ts_rank(to_tsvector('dutch', a.name || ' ' || coalesce(a.headline, '') || ' ' || coalesce(a.body, '') || ' ' || array_to_string(a.tags, ' ')), q.tsq),
      a.started_on
    from ads a, q
    where to_tsvector('dutch', a.name || ' ' || coalesce(a.headline, '') || ' ' || coalesce(a.body, '') || ' ' || array_to_string(a.tags, ' ')) @@ q.tsq
    union all
    select 'logboek', l.id, l.client_id, l.title,
      ts_headline('dutch', coalesce(l.details, ''), q.tsq, 'MaxWords=30, MinWords=12'),
      ts_rank(to_tsvector('dutch', l.title || ' ' || coalesce(l.details, '')), q.tsq),
      l.happened_on
    from activity_log l, q
    where to_tsvector('dutch', l.title || ' ' || coalesce(l.details, '')) @@ q.tsq
    union all
    select 'script', c.id, c.client_id, c.title,
      ts_headline('dutch', coalesce(c.script, ''), q.tsq, 'MaxWords=30, MinWords=12'),
      ts_rank(to_tsvector('dutch', c.title || ' ' || coalesce(c.script, '') || ' ' || coalesce(c.hook, '') || ' ' || coalesce(c.angle, '')), q.tsq),
      c.created_at::date
    from content_items c, q
    where to_tsvector('dutch', c.title || ' ' || coalesce(c.script, '') || ' ' || coalesce(c.hook, '') || ' ' || coalesce(c.angle, '')) @@ q.tsq
  ) r
  order by 6 desc
  limit 100
$$;

grant execute on function creative_performance(date, date), client_month_index(date, date),
  client_daily_stats_all(date, date), search_knowledge(text), can_see_ads(uuid[]) to authenticated, service_role;
grant select, insert, update, delete on ad_breakdowns, creative_battles to authenticated, service_role;
