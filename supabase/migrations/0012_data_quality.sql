-- Data-quality figures per client, counted in the database (no row limit).
create or replace function client_data_quality()
returns table (
  client_id uuid, leads bigint, with_ad_id bigint, linked_to_ad bigint, last_lead date,
  stage_status_conflicts bigint, clients_without_value bigint, leads_without_stage_id bigint
)
language sql stable security invoker set search_path = public as $$
  select client_id, count(*), count(*) filter (where meta_ad_id is not null), count(*) filter (where ad_id is not null),
    max(lead_date),
    count(*) filter (where stage = 'klant' and deal = 'verloren'),
    count(*) filter (where stage = 'klant' and deal_value is null),
    count(*) filter (where ghl_stage_id is null)
  from leads group by client_id
$$;
grant execute on function client_data_quality() to authenticated, service_role;
