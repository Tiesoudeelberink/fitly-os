-- FITLY OS – initial schema (phase 1).
-- Unknown values are NULL, never 0. No personal data of leads is stored.

create extension if not exists "pgcrypto";

create type client_status as enum ('onboarding', 'actief', 'gepauzeerd', 'gestopt');
create type client_type as enum ('personal_training', 'ems', 'gym', 'fysio', 'pilates', 'overig');
create type user_role as enum ('manager', 'media_buyer', 'sales');
create type fitly_stage as enum ('nieuwe_lead', 'follow_up', 'intake_gepland', 'show', 'klant', 'no_show', 'niet_geinteresseerd');
create type deal_status as enum ('open', 'gewonnen', 'verloren');
create type data_source as enum ('live', 'import');
create type knowledge_kind as enum ('script', 'creative', 'campagne', 'funnel', 'learning');
create type evidence_level as enum ('bewezen', 'mogelijke_verklaring', 'hypothese');

create table clients (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  type client_type,
  status client_status not null default 'onboarding',
  city text,
  meta_ad_account_id text unique,
  ghl_location_id text unique,
  drive_folder_url text,
  is_demo boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table contracts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  start_date date not null,
  end_date date,
  contract_value numeric(12,2),
  ad_budget numeric(12,2),
  standard_deal_value numeric(12,2),
  guarantee_type text,           -- e.g. 'omzet_x_investering'
  guarantee_target numeric(12,2), -- configurable per client
  offer text,
  created_at timestamptz not null default now(),
  unique (client_id, start_date)
);

create table profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text not null unique,
  role user_role not null,
  created_at timestamptz not null default now()
);

create table client_assignments (
  client_id uuid not null references clients(id) on delete cascade,
  profile_id uuid not null references profiles(user_id) on delete cascade,
  primary key (client_id, profile_id)
);

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  meta_campaign_id text not null unique,
  name text not null,
  status text,
  created_at timestamptz not null default now()
);

create table ads (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  campaign_id uuid references campaigns(id) on delete set null,
  meta_ad_id text not null unique,
  name text not null,
  status text,
  started_on date,
  format text,
  hook text,
  angle text,
  cta text,
  offer text,
  headline text,
  body text,
  meta_video_id text,
  thumbnail_path text,
  post_url text,
  drive_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table ad_stats_daily (
  ad_id uuid not null references ads(id) on delete cascade,
  date date not null,
  source data_source not null,
  spend numeric(12,2),
  impressions integer,
  clicks integer,
  leads integer,
  frequency numeric(8,3),
  synced_at timestamptz not null default now(),
  primary key (ad_id, date, source)
);

create table stage_mappings (
  client_id uuid not null references clients(id) on delete cascade,
  ghl_stage_id text not null,
  ghl_stage_name text not null,
  stage fitly_stage not null,
  confirmed boolean not null default false,
  primary key (client_id, ghl_stage_id)
);

create table leads (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  ad_id uuid references ads(id) on delete set null,
  ghl_opportunity_id text not null unique,
  meta_ad_id text,
  lead_date date,
  appointment_date date,
  client_date date,
  stage fitly_stage,
  deal deal_status,
  deal_value numeric(12,2),
  received_revenue numeric(12,2),
  synced_at timestamptz not null default now()
);

create table report_snapshots (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  source text not null,            -- e.g. 'performance_report_pdf', 'sheet'
  file_path text,
  metrics jsonb not null default '{}'::jsonb, -- confirmed figures; missing keys = unknown
  confirmed_by uuid references profiles(user_id),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (client_id, period_start, period_end, source)
);

create table knowledge_items (
  id uuid primary key default gen_random_uuid(),
  kind knowledge_kind not null,
  client_id uuid references clients(id) on delete set null,
  ad_id uuid references ads(id) on delete set null,
  title text not null,
  body text,
  url text,
  tags text[] not null default '{}',
  evidence evidence_level,
  created_by uuid references profiles(user_id),
  created_at timestamptz not null default now()
);

create table imports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references clients(id) on delete set null,
  kind text not null,
  file_name text,
  rows_total integer,
  rows_imported integer,
  rows_duplicate integer,
  errors jsonb,
  created_by uuid references profiles(user_id),
  created_at timestamptz not null default now()
);

create table sync_runs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references clients(id) on delete set null,
  source text not null,  -- 'meta' | 'ghl'
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running', -- running | ok | error
  rows_written integer,
  error text
);

-- Row-level security
alter table clients enable row level security;
alter table contracts enable row level security;
alter table profiles enable row level security;
alter table client_assignments enable row level security;
alter table campaigns enable row level security;
alter table ads enable row level security;
alter table ad_stats_daily enable row level security;
alter table stage_mappings enable row level security;
alter table leads enable row level security;
alter table report_snapshots enable row level security;
alter table knowledge_items enable row level security;
alter table imports enable row level security;
alter table sync_runs enable row level security;

create or replace function current_role_name() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where user_id = auth.uid()
$$;

create or replace function can_see_client(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case current_role_name()
    when 'manager' then true
    when 'sales' then true
    when 'media_buyer' then exists (
      select 1 from client_assignments a where a.client_id = cid and a.profile_id = auth.uid())
    else false end
$$;

create policy "read own profile or manager" on profiles for select
  using (user_id = auth.uid() or current_role_name() = 'manager');
create policy "manager manages profiles" on profiles for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');

create policy "see assignments" on client_assignments for select
  using (profile_id = auth.uid() or current_role_name() in ('manager', 'sales'));
create policy "manager manages assignments" on client_assignments for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');

-- Client-scoped tables: read when allowed to see the client; only managers write (syncs use the service role).
create policy "read clients" on clients for select using (can_see_client(id));
create policy "manager writes clients" on clients for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');

do $$
declare t text;
begin
  foreach t in array array['contracts','campaigns','ads','stage_mappings','leads','report_snapshots','imports','sync_runs']
  loop
    execute format('create policy "read %1$s" on %1$s for select using (client_id is null and current_role_name() = ''manager'' or can_see_client(client_id))', t);
    execute format('create policy "manager writes %1$s" on %1$s for all using (current_role_name() = ''manager'') with check (current_role_name() = ''manager'')', t);
  end loop;
end $$;

create policy "read stats" on ad_stats_daily for select
  using (exists (select 1 from ads where ads.id = ad_id and can_see_client(ads.client_id)));
create policy "manager writes stats" on ad_stats_daily for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');

create policy "read knowledge" on knowledge_items for select
  using (client_id is null and current_role_name() is not null or can_see_client(client_id));
create policy "write knowledge" on knowledge_items for all
  using (current_role_name() = 'manager' or (current_role_name() = 'media_buyer' and (client_id is null or can_see_client(client_id))))
  with check (current_role_name() = 'manager' or (current_role_name() = 'media_buyer' and (client_id is null or can_see_client(client_id))));
