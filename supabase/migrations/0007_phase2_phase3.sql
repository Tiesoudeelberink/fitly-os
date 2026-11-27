-- Phase 2 (Command Center) and phase 3 (daily operations & client management).

-- Meta: reach per ad per day, so frequency can be checked; ads.campaign_name already exists (0004).
alter table ad_stats_daily add column if not exists reach integer;
comment on column ad_stats_daily.clicks is 'Link clicks (Meta "link_click"), used for CTR.';

-- Sync log: which kind of run and which date range it covered.
alter table sync_runs add column if not exists kind text not null default 'api'
  check (kind in ('api', 'handmatige_import'));
alter table sync_runs add column if not exists range_start date;
alter table sync_runs add column if not exists range_end date;
alter table sync_runs add column if not exists note text;

-- Decision options for an ad (phase 2). Suggestions are computed in the app; what the media buyer
-- actually decided is stored in the activity log with the ad.
create type ad_decision as enum ('behouden', 'monitoren', 'opschalen', 'onderzoeken', 'pauzeren');

-- Media Buyer Activity Log and Campaign Change Log in one table, told apart by kind.
create type log_kind as enum ('activiteit', 'campagnewijziging', 'beslissing', 'klantcontact');
create table activity_log (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  ad_id uuid references ads(id) on delete set null,
  kind log_kind not null,
  decision ad_decision,
  title text not null,
  details text,
  happened_on date not null default current_date,
  created_by uuid references profiles(user_id) on delete set null,
  created_at timestamptz not null default now()
);
create index on activity_log (client_id, happened_on desc);

create type task_status as enum ('open', 'klaar');
create table tasks (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references clients(id) on delete cascade,
  title text not null,
  details text,
  due_date date,
  priority smallint not null default 2 check (priority between 1 and 3), -- 1 hoog, 2 normaal, 3 laag
  assignee uuid references profiles(user_id) on delete set null,
  status task_status not null default 'open',
  created_by uuid references profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index on tasks (status, due_date);

-- Weekly and monthly client updates. The app drafts them from data; a person checks, copies and
-- sends them. Nothing is sent automatically.
create table client_updates (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  kind text not null check (kind in ('week', 'maand')),
  period_start date not null,
  period_end date not null,
  body text not null,
  status text not null default 'concept' check (status in ('concept', 'verstuurd')),
  created_by uuid references profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (client_id, kind, period_start)
);

-- Client satisfaction check-ins.
create table client_checkins (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  checked_on date not null default current_date,
  score smallint check (score between 1 and 10),
  notes text,
  created_by uuid references profiles(user_id) on delete set null,
  created_at timestamptz not null default now()
);

-- Contract renewal status (one per contract).
alter table contracts add column if not exists renewal_status text
  check (renewal_status in ('nog_niet_besproken', 'in_gesprek', 'verlengd', 'stopt'));

-- Content stock and film days.
create type content_status as enum ('idee', 'script', 'gefilmd', 'gemonteerd', 'live');
create table shoot_days (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  shoot_date date not null,
  location text,
  notes text,
  created_at timestamptz not null default now()
);
create table content_items (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  title text not null,
  format text check (format in ('video', 'static', 'carrousel')),
  status content_status not null default 'idee',
  shoot_day_id uuid references shoot_days(id) on delete set null,
  ad_id uuid references ads(id) on delete set null,
  drive_url text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Client roadmaps for 3, 6 and 12 months.
create table roadmap_items (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  horizon smallint not null check (horizon in (3, 6, 12)),
  target_month date, -- first day of the month
  title text not null,
  details text,
  status text not null default 'gepland' check (status in ('gepland', 'bezig', 'klaar', 'vervallen')),
  created_at timestamptz not null default now()
);

-- Onboarding and offboarding checklists per client.
create table checklist_items (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  kind text not null check (kind in ('onboarding', 'offboarding')),
  position smallint not null,
  title text not null,
  done boolean not null default false,
  done_at timestamptz,
  done_by uuid references profiles(user_id) on delete set null,
  unique (client_id, kind, position)
);

-- Employee evaluations: managers only.
create table employee_evaluations (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(user_id) on delete cascade,
  period_start date not null,
  period_end date not null,
  strengths text,
  improvements text,
  agreements text,
  score smallint check (score between 1 and 10),
  created_by uuid references profiles(user_id) on delete set null,
  created_at timestamptz not null default now()
);

-- Row-level security.
alter table activity_log enable row level security;
alter table tasks enable row level security;
alter table client_updates enable row level security;
alter table client_checkins enable row level security;
alter table shoot_days enable row level security;
alter table content_items enable row level security;
alter table roadmap_items enable row level security;
alter table checklist_items enable row level security;
alter table employee_evaluations enable row level security;

-- Operational client tables: whoever may see the client reads them; managers and the client's
-- media buyers write them. Sales reads only.
do $$
declare t text;
begin
  foreach t in array array['activity_log','client_updates','client_checkins','shoot_days','content_items','roadmap_items','checklist_items']
  loop
    execute format('create policy "read %1$s" on %1$s for select using (can_see_client(client_id))', t);
    execute format('create policy "team writes %1$s" on %1$s for all using (current_role_name() in (''manager'',''media_buyer'') and can_see_client(client_id)) with check (current_role_name() in (''manager'',''media_buyer'') and can_see_client(client_id))', t);
  end loop;
end $$;

-- Tasks: general tasks (no client) are visible to the whole team; client tasks follow the client.
create policy "read tasks" on tasks for select
  using (current_role_name() is not null and (client_id is null or can_see_client(client_id)));
create policy "team writes tasks" on tasks for all
  using (current_role_name() is not null and (client_id is null or can_see_client(client_id)))
  with check (current_role_name() is not null and (client_id is null or can_see_client(client_id)));

create policy "manager manages evaluations" on employee_evaluations for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');
create policy "own evaluations" on employee_evaluations for select
  using (profile_id = auth.uid());

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
