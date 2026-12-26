-- Weekupdate Generator in FITLY OS (was Softr). Every generation is a new version of a week's update:
-- an edited concept keeps its AI text next to it, a sent version never changes. When a version is
-- marked as sent, the app also writes it to client_updates (the archive the rest of the app reads).
-- Nothing is sent to the client by the app.
create table if not exists weekupdate_versions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  week_number int not null check (week_number > 0),
  period_start date not null,
  period_end date not null,
  version int not null check (version > 0),
  status text not null default 'concept' check (status in ('concept', 'te_controleren', 'goedgekeurd', 'verstuurd')),
  format text not null check (format in ('Basic', 'Plus')),
  body text not null,
  ai_body text,
  input text,
  kpis text,
  sources text,
  client_actions text,
  tasks_text text,
  media_buyer text,
  approved_at timestamptz,
  sent_at timestamptz,
  created_by uuid references profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  unique (client_id, week_number, version)
);
create index if not exists weekupdate_versions_client on weekupdate_versions (client_id, week_number desc);
alter table weekupdate_versions enable row level security;
drop policy if exists "read weekupdate_versions" on weekupdate_versions;
create policy "read weekupdate_versions" on weekupdate_versions for select using (can_see_client(client_id));
drop policy if exists "team writes weekupdate_versions" on weekupdate_versions;
create policy "team writes weekupdate_versions" on weekupdate_versions for all
  using (current_role_name() in ('manager', 'media_buyer') and can_see_client(client_id))
  with check (current_role_name() in ('manager', 'media_buyer') and can_see_client(client_id));
