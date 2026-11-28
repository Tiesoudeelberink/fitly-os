-- Appointments from the GHL calendars (intake call, trial session), per lead. Booked, cancelled and
-- whether the client marked a show or no-show. No names or contact details. Additive only.
create table if not exists lead_appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  ghl_appointment_id text not null unique,
  calendar_kind text not null,            -- kennismaking, proefsessie, proef_opvolging, ...
  status text not null,                   -- confirmed, cancelled, showed, noshow, invalid
  starts_at timestamptz not null,
  booked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists lead_appointments_lead on lead_appointments (lead_id, starts_at);
alter table lead_appointments enable row level security;
drop policy if exists "read lead_appointments" on lead_appointments;
create policy "read lead_appointments" on lead_appointments for select using (can_see_client(client_id));
drop policy if exists "manager writes lead_appointments" on lead_appointments;
create policy "manager writes lead_appointments" on lead_appointments for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');
grant select, insert, update, delete on lead_appointments to authenticated, service_role;
