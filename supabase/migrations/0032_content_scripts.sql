-- Content & Scripts in FITLY OS (was Softr): film days as plans, scripts with a version history, the
-- test plan, the status of Drive videos in the backlog and the learnings. What is in Drive and what ran
-- in Meta stays FITLY OS data (creative_assets, ads); these tables hold what the team manages.
create table if not exists content_filmdays (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  name text not null,
  key text not null,
  shoot_date date,
  location text, speakers text, offer text, audience text, goal text,
  status text not null default 'Concept' check (status in ('Concept','In voorbereiding','Gepland','Gefilmd','In montage','Afgerond','Geëvalueerd')),
  drive_link text, notes text,
  created_at timestamptz not null default now(),
  unique (client_id, key)
);
create table if not exists content_scripts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  title text not null,
  status text not null default 'Concept' check (status in ('Idee','Concept','Script','Goedgekeurd','Filmdag gepland','Gefilmd','In montage','Gemonteerd','Live','Geëvalueerd','Gearchiveerd')),
  hook text, angle text, script text, film_date date, drive_link text,
  filmday_id uuid references content_filmdays(id) on delete set null,
  hypothesis text, audience text, offer text, cta text, author text,
  version int not null default 1,
  source_item_id uuid unique references content_items(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists content_scripts_client on content_scripts (client_id);
create table if not exists content_script_versions (
  id uuid primary key default gen_random_uuid(),
  script_id uuid not null references content_scripts(id) on delete cascade,
  version int not null,
  kind text not null check (kind in ('Oorspronkelijk AI-script','Handmatig aangepast','Definitief gefilmd','Definitief gemonteerd','Geïmporteerd')),
  text text, hook text, by_name text, note text,
  created_at timestamptz not null default now(),
  unique (script_id, version)
);
create table if not exists content_learnings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  title text not null,
  kind text not null default 'Creative',
  evidence text not null check (evidence in ('Bevestigd','Aannemelijk','Voorlopig','Onbewezen','Weerlegd')),
  text text, history text, creatives text, last_evaluation date, relevance text,
  created_at timestamptz not null default now()
);
create table if not exists content_tests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  title text not null,
  start_date date, creative text, file text, hypothesis text,
  variable text check (variable in ('Hook','Body','CTA','Angle','Aanbod','Spreker','Format','Anders')),
  why text,
  potential text check (potential in ('Hoog','Midden','Laag')),
  priority text check (priority in ('Hoog','Midden','Laag')),
  budget numeric(10,2), criterion text, evaluation_date date, owner text,
  status text not null default 'Voorgesteld' check (status in ('Voorgesteld','Goedgekeurd','Gepland','In montage','Live','Wacht op resultaten','Geëvalueerd','Afgerond')),
  outcome text,
  confirmed text check (confirmed in ('Ja','Nee','Deels','Onbeslist')),
  learning_id uuid references content_learnings(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists content_backlog (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  file_id text not null,
  file_name text,
  priority text check (priority in ('Hoog','Midden','Laag')),
  status text not null default 'Actief' check (status in ('Actief','Verouderd aanbod','Nieuwe opname nodig','Gearchiveerd')),
  note text,
  unique (client_id, file_id)
);

do $$
declare t text;
begin
  foreach t in array array['content_filmdays','content_scripts','content_learnings','content_tests','content_backlog'] loop
    execute format('alter table %1$s enable row level security', t);
    execute format('drop policy if exists "read %1$s" on %1$s', t);
    execute format('create policy "read %1$s" on %1$s for select using (can_see_client(client_id))', t);
    execute format('drop policy if exists "team writes %1$s" on %1$s', t);
    execute format('create policy "team writes %1$s" on %1$s for all using (current_role_name() in (''manager'',''media_buyer'') and can_see_client(client_id)) with check (current_role_name() in (''manager'',''media_buyer'') and can_see_client(client_id))', t);
  end loop;
end $$;
alter table content_script_versions enable row level security;
drop policy if exists "read content_script_versions" on content_script_versions;
create policy "read content_script_versions" on content_script_versions for select
  using (exists (select 1 from content_scripts s where s.id = script_id and can_see_client(s.client_id)));
drop policy if exists "team writes content_script_versions" on content_script_versions;
create policy "team writes content_script_versions" on content_script_versions for all
  using (current_role_name() in ('manager','media_buyer') and exists (select 1 from content_scripts s where s.id = script_id and can_see_client(s.client_id)))
  with check (current_role_name() in ('manager','media_buyer') and exists (select 1 from content_scripts s where s.id = script_id and can_see_client(s.client_id)));

-- Start from what FITLY OS already holds: film days from shoot_days, scripts from content_items.
insert into content_filmdays (client_id, name, key, shoot_date, status, drive_link, notes)
select s.client_id, coalesce(substring(s.notes from '^(Filmdag \d+)'), 'Filmdag ' || to_char(s.shoot_date, 'DD-MM-YYYY')),
       coalesce(substring(s.notes from '^(Filmdag \d+)'), to_char(s.shoot_date, 'YYYY-MM-DD')), s.shoot_date, 'Afgerond', s.drive_folder_url, s.notes
from shoot_days s
on conflict (client_id, key) do nothing;

insert into content_scripts (client_id, title, status, hook, angle, script, filmday_id, author, version, source_item_id)
select ci.client_id, ci.title,
       case ci.status::text when 'idee' then 'Idee' when 'script' then 'Script' when 'gefilmd' then 'Gefilmd' when 'gemonteerd' then 'Gemonteerd' when 'live' then 'Live' when 'gearchiveerd' then 'Gearchiveerd' else 'Concept' end,
       ci.hook, ci.angle, ci.script,
       (select f.id from content_filmdays f join shoot_days s on s.client_id = f.client_id and s.shoot_date = f.shoot_date where s.id = ci.shoot_day_id limit 1),
       'Geïmporteerd', 1, ci.id
from content_items ci
where ci.script is not null or ci.hook is not null
on conflict (source_item_id) do nothing;

insert into content_script_versions (script_id, version, kind, text, hook, by_name, note)
select s.id, 1, 'Geïmporteerd', s.script, s.hook, 'Geïmporteerd', 'Uit FITLY OS (content_items)'
from content_scripts s where s.source_item_id is not null
on conflict (script_id, version) do nothing;
