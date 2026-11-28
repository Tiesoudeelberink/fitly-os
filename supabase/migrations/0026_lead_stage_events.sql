-- Stage history per lead from GHL ("Opportunity moved from X to Y"): when a lead reached a telephone
-- intake, an on-site intake, a show, a no-show or became a client, even if it moved on later. Only
-- the event ID, time and stage names are stored; no names or contact details. Additive only.
create table if not exists lead_stage_events (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  ghl_event_id text not null unique,
  happened_at timestamptz not null,
  from_stage text,
  to_stage text not null,
  created_at timestamptz not null default now()
);
create index if not exists lead_stage_events_lead on lead_stage_events (lead_id, happened_at);
alter table lead_stage_events enable row level security;
drop policy if exists "read lead_stage_events" on lead_stage_events;
create policy "read lead_stage_events" on lead_stage_events for select using (can_see_client(client_id));
drop policy if exists "manager writes lead_stage_events" on lead_stage_events;
create policy "manager writes lead_stage_events" on lead_stage_events for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');
grant select, insert, update, delete on lead_stage_events to authenticated, service_role;
