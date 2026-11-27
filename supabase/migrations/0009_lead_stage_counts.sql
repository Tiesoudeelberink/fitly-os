-- Leads per client and Fitly stage for leads that came in within a period (sales analysis).
create or replace function lead_stage_counts(p_since date, p_until date)
returns table (client_id uuid, stage fitly_stage, deal deal_status, leads bigint)
language sql stable security invoker set search_path = public as $$
  select l.client_id, l.stage, l.deal, count(*)
  from leads l
  where l.lead_date is not null and (p_since is null or l.lead_date >= p_since) and l.lead_date <= p_until
  group by l.client_id, l.stage, l.deal
$$;
grant execute on function lead_stage_counts(date, date) to authenticated, service_role;
