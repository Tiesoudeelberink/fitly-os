-- Invites: only invited e-mail addresses can create an account. When an invited person signs in
-- for the first time, their profile and role are created from the invite.
create table invites (
  email text primary key check (email = lower(email)),
  role user_role not null,
  full_name text,
  invited_by uuid references profiles(user_id),
  created_at timestamptz not null default now()
);
alter table invites enable row level security;
create policy "manager manages invites" on invites for all
  using (current_role_name() = 'manager') with check (current_role_name() = 'manager');

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (user_id, email, full_name, role)
  select new.id, i.email, i.full_name, i.role from invites i where i.email = lower(new.email)
  on conflict (user_id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();
