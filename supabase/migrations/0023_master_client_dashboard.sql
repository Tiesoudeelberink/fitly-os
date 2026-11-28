-- Master Client Dashboard (pilot Balans Studio). Additive only: no existing column or row is removed.
-- Adds what the dashboard needs and FITLY OS did not store yet: contract terms for the guarantee,
-- unique videos (Drive files) and their link to Meta ads, funnel versions with form questions,
-- lead activities (calls), the 30-day plan and next test, stored benchmarks, and keys that keep
-- imported log events from being added twice.

-- 1. Contract terms. Every client can have other terms; nothing here has a default amount.
alter table contracts
  add column if not exists phase text,                    -- e.g. "Traject 1", "Verlenging"
  add column if not exists guarantee_start date,          -- null = contract start
  add column if not exists guarantee_end date,            -- null = contract end
  add column if not exists revenue_definition text not null default 'exacte_dealwaarde'
    check (revenue_definition in ('exacte_dealwaarde', 'dealwaarde_incl_standaard', 'ontvangen_omzet')),
  add column if not exists discount numeric,
  add column if not exists extension_terms text,          -- when we keep working for free
  add column if not exists renewal_terms text;

-- 2. Filming days: one per client and date, with the Drive folder of the footage.
alter table shoot_days add column if not exists drive_folder_url text;
create unique index if not exists shoot_days_client_date on shoot_days (client_id, shoot_date);

-- 3. Unique videos (and images) in Google Drive. The Drive file ID is the key; a file is never
--    registered twice. Status is the media buyer's call and stays null (unknown) until set.
create table if not exists creative_assets (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  drive_file_id text not null unique,
  file_name text not null,
  drive_url text,
  mime_type text,
  folder_path text,
  shoot_day_id uuid references shoot_days(id) on delete set null,
  hook text,
  body text,
  cta text,
  script text,
  angle text,
  creative_type text,
  status text check (status in ('live', 'historisch', 'retest', 'ongebruikt')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists creative_assets_client on creative_assets (client_id);

-- 4. Which ads ran a video. One video can run in many ads (ad sets, copies); a proposed match only
--    counts once a person has confirmed it.
create table if not exists creative_ad_links (
  asset_id uuid not null references creative_assets(id) on delete cascade,
  ad_id uuid not null references ads(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  match_status text not null default 'voorgesteld' check (match_status in ('voorgesteld', 'bevestigd', 'afgewezen')),
  match_reason text,
  confirmed_by uuid references profiles(user_id) on delete set null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (asset_id, ad_id)
);
create or replace function check_creative_link_client() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from creative_assets where id = new.asset_id and client_id = new.client_id)
     or not exists (select 1 from ads where id = new.ad_id and client_id = new.client_id) then
    raise exception 'Video en advertentie horen niet bij dezelfde klant';
  end if;
  return new;
end $$;
drop trigger if exists creative_ad_links_client on creative_ad_links;
create trigger creative_ad_links_client before insert or update on creative_ad_links
  for each row execute function check_creative_link_client();

-- 5. Funnel versions: the lead form and its questions over time. Form answers are not stored here.
create table if not exists funnel_versions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  name text not null,
  start_date date,
  end_date date,
  questions jsonb not null default '[]'::jsonb,   -- [{"vraag": "...", "opties": ["..."]}]
  notes text,
  source text,
  created_at timestamptz not null default now(),
  unique (client_id, name)
);

-- 6. Lead activities from GHL (calls, messages). Filled by the GHL sync once it is live; empty means
--    unknown, so call rate and first call time show as unknown, never 0%.
create table if not exists lead_activities (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  lead_id uuid not null references leads(id) on delete cascade,
  ghl_activity_id text unique,
  kind text not null check (kind in ('belpoging', 'gesprek', 'sms', 'whatsapp', 'email')),
  mode text not null check (mode in ('persoonlijk', 'automatisch')),
  happened_at timestamptz not null,
  reached boolean,
  created_at timestamptz not null default now()
);
create index if not exists lead_activities_lead on lead_activities (lead_id, happened_at);

-- 7. Action items: urgency and when to evaluate the outcome.
alter table tasks
  add column if not exists urgency text check (urgency in ('hoog', 'middel', 'laag')),
  add column if not exists evaluation_date date;

-- 8. The plan for the next 30 days and the next test, per client.
create table if not exists client_plans (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  kind text not null check (kind in ('strategie_30d', 'volgende_test')),
  title text not null,
  details text,
  due_date date,
  status text not null default 'gepland' check (status in ('gepland', 'loopt', 'klaar', 'vervallen')),
  created_by uuid references profiles(user_id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists client_plans_client on client_plans (client_id, kind);

-- 9. Benchmarks as a stored set (median per client type and period), with source and import date.
create table if not exists benchmark_values (
  id uuid primary key default gen_random_uuid(),
  segment text not null,          -- client type label (PT, EMS, Sportschool, Overig) or 'alle'
  period text not null,           -- e.g. 'eerste_3_maanden', 'totaal'
  metric text not null,           -- cpl, cost_per_client, booking_rate, ...
  median numeric,
  sample_size integer,
  source text not null,
  imported_at timestamptz not null default now(),
  unique (segment, period, metric, source)
);

-- 10. Imported log events (optimisation log, Meta activity) carry a key, so a re-import never
--     doubles them. Entries typed in the app keep source 'app' and no key.
alter table activity_log
  add column if not exists source text not null default 'app',
  add column if not exists external_key text;
create unique index if not exists activity_log_external_key on activity_log (client_id, external_key) where external_key is not null;

-- Row-level security: whoever may see the client reads; managers and the client's media buyers
-- write the operational tables; lead activities and benchmarks are written by the sync/import only.
alter table creative_assets enable row level security;
alter table creative_ad_links enable row level security;
alter table funnel_versions enable row level security;
alter table lead_activities enable row level security;
alter table client_plans enable row level security;
alter table benchmark_values enable row level security;

do $$
declare t text;
begin
  foreach t in array array['creative_assets','creative_ad_links','funnel_versions','client_plans']
  loop
    execute format('drop policy if exists "read %1$s" on %1$s', t);
    execute format('drop policy if exists "team writes %1$s" on %1$s', t);
    execute format('create policy "read %1$s" on %1$s for select using (can_see_client(client_id))', t);
    execute format('create policy "team writes %1$s" on %1$s for all using (current_role_name() in (''manager'',''media_buyer'') and can_see_client(client_id)) with check (current_role_name() in (''manager'',''media_buyer'') and can_see_client(client_id))', t);
  end loop;
end $$;

drop policy if exists "read lead_activities" on lead_activities;
create policy "read lead_activities" on lead_activities for select using (can_see_client(client_id));
drop policy if exists "manager writes lead_activities" on lead_activities;
create policy "manager writes lead_activities" on lead_activities for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');

drop policy if exists "team reads benchmarks" on benchmark_values;
create policy "team reads benchmarks" on benchmark_values for select using (current_role_name() is not null);
drop policy if exists "manager writes benchmarks" on benchmark_values;
create policy "manager writes benchmarks" on benchmark_values for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');

grant select, insert, update, delete on creative_assets, creative_ad_links, funnel_versions, lead_activities,
  client_plans, benchmark_values to authenticated, service_role;
