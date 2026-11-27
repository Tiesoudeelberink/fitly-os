-- GHL results per client per month since the client's first ad spend (month 1 = first 30-ish days).
create or replace function client_month_funnel(p_until date)
returns table (client_id uuid, first_spend date, month_no integer, leads bigint, clients bigint)
language sql stable security invoker set search_path = public as $$
  with f as (
    select client_id, min(date) filter (where spend > 0) as first_spend
    from client_daily_stats_all(null, p_until) group by client_id
  )
  select l.client_id, f.first_spend,
    ((extract(year from age(l.lead_date, f.first_spend)) * 12 + extract(month from age(l.lead_date, f.first_spend)))::int + 1),
    count(*), count(*) filter (where l.stage = 'klant')
  from leads l join f on f.client_id = l.client_id
  where f.first_spend is not null and l.lead_date >= f.first_spend and l.lead_date <= p_until
  group by 1, 2, 3
$$;
grant execute on function client_month_funnel(date) to authenticated, service_role;
