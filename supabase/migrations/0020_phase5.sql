-- Phase 5: decision evaluation. For each logged decision or campaign change, the 14 days before
-- and the 14 days after (the day itself excluded), for the ad it concerns or else the whole client.
-- This shows what happened next; it does not prove the decision caused it (season, budget, other
-- changes also play a part). Whether a window is fully known follows from the sync ranges (app).
create or replace function decision_evaluation(p_limit integer default 150)
returns table (
  log_id uuid, client_id uuid, ad_id uuid, happened_on date, kind log_kind, decision ad_decision, title text,
  before_spend numeric, before_meta_leads bigint, after_spend numeric, after_meta_leads bigint,
  before_leads bigint, after_leads bigint, before_intakes bigint, after_intakes bigint
)
language sql stable security invoker set search_path = public as $$
  with e as (
    select l.*, a.meta_ad_id
    from activity_log l left join ads a on a.id = l.ad_id
    where l.kind in ('beslissing', 'campagnewijziging')
    order by l.happened_on desc, l.created_at desc
    limit p_limit
  ),
  s as (
    select distinct on (d.ad_id, d.date) d.ad_id, d.date, d.spend, d.leads, a.client_id
    from ad_stats_daily d join ads a on a.id = d.ad_id
    where d.date >= (select min(happened_on) - 14 from e) and d.date <= (select max(happened_on) + 14 from e)
    order by d.ad_id, d.date, (d.source = 'live') desc
  )
  select e.id, e.client_id, e.ad_id, e.happened_on, e.kind, e.decision, e.title,
    coalesce(m.b_spend, 0), coalesce(m.b_leads, 0), coalesce(m.a_spend, 0), coalesce(m.a_leads, 0),
    coalesce(g.b_leads, 0), coalesce(g.a_leads, 0), coalesce(g.b_int, 0), coalesce(g.a_int, 0)
  from e
  left join lateral (
    select
      sum(s.spend) filter (where s.date between e.happened_on - 14 and e.happened_on - 1) as b_spend,
      sum(s.leads) filter (where s.date between e.happened_on - 14 and e.happened_on - 1) as b_leads,
      sum(s.spend) filter (where s.date between e.happened_on + 1 and e.happened_on + 14) as a_spend,
      sum(s.leads) filter (where s.date between e.happened_on + 1 and e.happened_on + 14) as a_leads
    from s where s.client_id = e.client_id and (e.ad_id is null or s.ad_id = e.ad_id)
  ) m on true
  left join lateral (
    select
      count(*) filter (where ld.lead_date between e.happened_on - 14 and e.happened_on - 1) as b_leads,
      count(*) filter (where ld.lead_date between e.happened_on + 1 and e.happened_on + 14) as a_leads,
      count(*) filter (where ld.reached_intake and ld.lead_date between e.happened_on - 14 and e.happened_on - 1) as b_int,
      count(*) filter (where ld.reached_intake and ld.lead_date between e.happened_on + 1 and e.happened_on + 14) as a_int
    from leads ld
    where ld.client_id = e.client_id and (e.ad_id is null or ld.meta_ad_id = e.meta_ad_id)
      and ld.lead_date between e.happened_on - 14 and e.happened_on + 14
  ) g on true
  order by e.happened_on desc
$$;
grant execute on function decision_evaluation(integer) to authenticated, service_role;
