-- Audience and placement totals over many ads (optionally one client or one client type).
create or replace function breakdown_summary(p_client uuid default null, p_type text default null)
returns table (dimension text, key1 text, key2 text, ads bigint, spend numeric, impressions bigint, leads bigint, period_start date, period_end date)
language sql stable security invoker set search_path = public as $$
  select b.dimension, b.key1, b.key2, count(distinct b.ad_id), sum(b.spend), sum(b.impressions), sum(b.leads), min(b.period_start), max(b.period_end)
  from ad_breakdowns b join ads a on a.id = b.ad_id join clients c on c.id = a.client_id
  where (p_client is null or a.client_id = p_client) and (p_type is null or c.type::text = p_type) and not c.is_demo
  group by 1, 2, 3
$$;
grant execute on function breakdown_summary(uuid, text) to authenticated, service_role;
