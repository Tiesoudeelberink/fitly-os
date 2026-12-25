-- Trajecten: per client the contract phases (first months with a revenue guarantee, then extensions),
-- each with its own ad budget per month and guarantee. The clock runs on spend: one month's ad budget
-- spent = one month done. Revenue comes from GHL (deal value of clients won), never stored here.
-- Additive only; no personal data.
create table if not exists trajecten (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  naam text not null check (length(naam) between 1 and 80),
  soort text not null check (soort in ('eerste', 'verlenging')),
  start_date date not null,
  maanden int not null check (maanden between 1 and 24),
  budget_per_maand numeric(12,2) not null check (budget_per_maand > 0),
  garantie numeric(12,2) check (garantie >= 0),
  notitie text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, start_date)
);
alter table trajecten enable row level security;
drop policy if exists "read trajecten" on trajecten;
create policy "read trajecten" on trajecten for select using (can_see_client(client_id));
drop policy if exists "manager writes trajecten" on trajecten;
create policy "manager writes trajecten" on trajecten for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');
grant select, insert, update, delete on trajecten to authenticated, service_role;

-- Balans Studio: the first traject and the first extension (start of the extension assumed 23-11-2026).
insert into trajecten (client_id, naam, soort, start_date, maanden, budget_per_maand, garantie, notitie)
select c.id, v.naam, v.soort, v.start::date, 3, 500, v.garantie, v.notitie
from clients c,
  (values
    ('Traject 1', 'eerste', '2026-08-21', 7000, 'Eerste traject met resultaatgarantie.'),
    ('Verlenging 1', 'verlenging', '2026-11-23', 3750, 'Verlengd voor 3 maanden; startdatum aangenomen.')
  ) as v(naam, soort, start, garantie, notitie)
where c.slug = 'balans-studio-oisterwijk'
on conflict (client_id, start_date) do nothing;
