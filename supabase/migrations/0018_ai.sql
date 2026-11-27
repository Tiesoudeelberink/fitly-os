-- Phase 5: every AI result is stored with its input period, model and author, so advice can be
-- traced back and later compared with what happened.
create table ai_outputs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references clients(id) on delete cascade,
  kind text not null check (kind in ('vraag', 'account_analyse', 'creative_briefing', 'filmdag', 'verlengingsplan', 'salesplan')),
  question text,
  output jsonb not null,
  model text not null,
  data_until date not null,
  input_tokens integer,
  output_tokens integer,
  created_by uuid references profiles(user_id) on delete set null,
  created_at timestamptz not null default now()
);
create index on ai_outputs (client_id, created_at desc);
alter table ai_outputs enable row level security;
create policy "read ai" on ai_outputs for select
  using (current_role_name() is not null and (client_id is null or can_see_client(client_id)));
create policy "team adds ai" on ai_outputs for insert
  with check (current_role_name() is not null and (client_id is null or can_see_client(client_id)) and created_by = auth.uid());
create policy "manager deletes ai" on ai_outputs for delete using (current_role_name() = 'manager');
grant select, insert, delete on ai_outputs to authenticated, service_role;
