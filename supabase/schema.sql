-- Theta Publishers CRM — initial schema.
-- Run in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: it only creates things that do not exist yet.

-- ───────────────────────── Users ─────────────────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  role        text not null default 'sales' check (role in ('admin', 'sales')),
  created_at  timestamptz not null default now()
);

-- Create a profile automatically whenever someone signs up / is invited.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ───────────────────────── Clients ─────────────────────────
create table if not exists public.clients (
  id             uuid primary key default gen_random_uuid(),
  college_name   text not null,
  contact_person text not null,
  address        text not null default '',
  country        text not null default 'India',
  state          text not null default '',
  city           text not null default '',
  pin_code       text not null default '',
  reg_mobile     text not null,
  whatsapp       text not null default '',
  phone          text not null default '',
  email          text not null default '',
  other_email    text not null default '',
  gstn           text not null default '',
  assigned_user  uuid references public.profiles(id) on delete set null,
  remarks        text not null default '',
  created_by     uuid not null default auth.uid() references public.profiles(id),
  created_at     timestamptz not null default now()
);

-- ───────────────────────── Contacts ─────────────────────────
create table if not exists public.contacts (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  organization text not null,
  mobile       text not null,
  email        text not null default '',
  city         text not null default '',
  source       text not null default '',
  remarks      text not null default '',
  assigned_to  uuid references public.profiles(id) on delete set null,
  created_by   uuid not null default auth.uid() references public.profiles(id),
  created_at   timestamptz not null default now()
);
create index if not exists contacts_assigned_idx on public.contacts (assigned_to);

-- ───────────────────────── Follow-ups ─────────────────────────
create table if not exists public.follow_ups (
  id          uuid primary key default gen_random_uuid(),
  contact_id  uuid not null references public.contacts(id) on delete cascade,
  due_date    date not null,
  mode        text not null default 'Call',
  notes       text not null default '',
  status      text not null default 'Pending' check (status in ('Pending', 'Done', 'Cancelled')),
  created_by  uuid not null default auth.uid() references public.profiles(id),
  created_at  timestamptz not null default now()
);
create index if not exists follow_ups_due_idx on public.follow_ups (status, due_date);

-- ───────────────────────── Row-level security ─────────────────────────
alter table public.profiles   enable row level security;
alter table public.clients    enable row level security;
alter table public.contacts   enable row level security;
alter table public.follow_ups enable row level security;

-- profiles: everyone signed in can see names (needed for Assign/Transfer); only admins edit.
drop policy if exists profiles_read  on public.profiles;
drop policy if exists profiles_admin on public.profiles;
create policy profiles_read  on public.profiles for select to authenticated using (true);
create policy profiles_admin on public.profiles for all    to authenticated using (public.is_admin()) with check (public.is_admin());

-- clients: any signed-in team member can read/write; only admins delete.
drop policy if exists clients_rw  on public.clients;
drop policy if exists clients_del on public.clients;
create policy clients_rw  on public.clients for all    to authenticated using (true) with check (true);
create policy clients_del on public.clients for delete to authenticated using (public.is_admin());

-- contacts: admins see everything; sales see contacts assigned to or created by them.
-- The update check is deliberately loose so a contact can be transferred to someone else.
drop policy if exists contacts_select on public.contacts;
drop policy if exists contacts_insert on public.contacts;
drop policy if exists contacts_update on public.contacts;
drop policy if exists contacts_delete on public.contacts;
create policy contacts_select on public.contacts for select to authenticated
  using (public.is_admin() or assigned_to = auth.uid() or created_by = auth.uid());
create policy contacts_insert on public.contacts for insert to authenticated
  with check (created_by = auth.uid());
create policy contacts_update on public.contacts for update to authenticated
  using (public.is_admin() or assigned_to = auth.uid() or created_by = auth.uid())
  with check (auth.uid() is not null);
create policy contacts_delete on public.contacts for delete to authenticated
  using (public.is_admin() or created_by = auth.uid());

-- follow-ups: same visibility as the contact they belong to.
drop policy if exists follow_ups_all on public.follow_ups;
create policy follow_ups_all on public.follow_ups for all to authenticated
  using (exists (select 1 from public.contacts c where c.id = contact_id
         and (public.is_admin() or c.assigned_to = auth.uid() or c.created_by = auth.uid())))
  with check (exists (select 1 from public.contacts c where c.id = contact_id
         and (public.is_admin() or c.assigned_to = auth.uid() or c.created_by = auth.uid())));

-- ───────────────────────── Table privileges ─────────────────────────
-- Row-level security decides WHICH rows; these grants let signed-in users touch the tables at all.
-- Anonymous (not signed in) visitors get nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.clients, public.contacts, public.follow_ups to authenticated;
