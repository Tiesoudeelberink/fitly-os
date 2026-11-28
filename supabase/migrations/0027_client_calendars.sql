-- Per client: which GHL calendar is which intake step and which booking route. Configurable per
-- account, because a "regular" calendar is not automatically a direct campaign booking. Unverified
-- mappings are shown as such. No personal data. Additive only.
create table if not exists client_calendars (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  ghl_calendar_id text not null,
  name text not null,
  calendar_kind text not null,           -- the kind stored on lead_appointments (kennismaking, proefsessie, ...)
  intake_type text not null check (intake_type in ('telefonisch', 'locatie', 'overig')),
  route text not null default 'onbekend' check (route in ('campagne', 'opvolglink', 'overig', 'onbekend')),
  verified boolean not null default false, -- true once the function and origin of the calendar are checked
  notes text,
  created_at timestamptz not null default now(),
  unique (client_id, ghl_calendar_id),
  unique (client_id, calendar_kind)
);
alter table client_calendars enable row level security;
drop policy if exists "read client_calendars" on client_calendars;
create policy "read client_calendars" on client_calendars for select using (can_see_client(client_id));
drop policy if exists "manager writes client_calendars" on client_calendars;
create policy "manager writes client_calendars" on client_calendars for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');
grant select, insert, update, delete on client_calendars to authenticated, service_role;

-- Balans Studio (pilot): the three calendars found in GoHighLevel. Route of the regular calendar is
-- unknown until checked; the follow-up calendar is the Fitly follow-up link by name, not yet verified.
insert into client_calendars (client_id, ghl_calendar_id, name, calendar_kind, intake_type, route, verified, notes)
select c.id, v.cal, v.name, v.kind, v.itype, v.route, false, v.notes
from clients c,
  (values
    ('2YMDHvm5CD7PYaS5iutn', 'Korte kennismaking met Nancy van Balans Studio', 'kennismaking', 'telefonisch', 'onbekend', 'Telefonische kennismaking.'),
    ('YNlIssdieqqbWye7tOWv', '(OPVOLGING) Proefsessie | Balans Studio', 'proef_opvolging', 'locatie', 'opvolglink', 'Opvolg-agenda: op naam de Fitly-opvolglink; nog te bevestigen.'),
    ('dLbWK5dRZ7X9GEf5iDVT', 'Proefsessie | Balans Studio', 'proefsessie', 'locatie', 'onbekend', 'Reguliere agenda: herkomst (campagne of handmatig) niet bevestigd.')
  ) as v(cal, name, kind, itype, route, notes)
where c.slug = 'balans-studio-oisterwijk'
on conflict (client_id, ghl_calendar_id) do nothing;
