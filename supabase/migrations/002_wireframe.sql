-- Theta Publishers CRM — wireframe migration (002).
-- Run AFTER supabase/schema.sql, in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run. Old contacts/follow_ups data is copied into the new tables, then the
-- old tables are renamed to _legacy_* (never dropped) so you can roll back.

-- ───────────────────────── Lookups ─────────────────────────
create table if not exists public.states (
  id   uuid primary key default gen_random_uuid(),
  name text not null unique
);
create table if not exists public.cities (
  id       uuid primary key default gen_random_uuid(),
  state_id uuid references public.states(id) on delete cascade,
  name     text not null
);
create unique index if not exists cities_state_name_uq
  on public.cities (coalesce(state_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));

create table if not exists public.college_types (   -- "stream": Nursing, Pharmacy, ...
  id   uuid primary key default gen_random_uuid(),
  name text not null unique
);
create table if not exists public.contact_types (
  id   uuid primary key default gen_random_uuid(),
  name text not null unique
);
create table if not exists public.sub_categories (
  id              uuid primary key default gen_random_uuid(),
  contact_type_id uuid not null references public.contact_types(id) on delete cascade,
  name            text not null,
  unique (contact_type_id, name)
);

insert into public.states (name) values
  ('Andhra Pradesh'),('Arunachal Pradesh'),('Assam'),('Bihar'),('Chhattisgarh'),('Goa'),('Gujarat'),
  ('Haryana'),('Himachal Pradesh'),('Jharkhand'),('Karnataka'),('Kerala'),('Madhya Pradesh'),
  ('Maharashtra'),('Manipur'),('Meghalaya'),('Mizoram'),('Nagaland'),('Odisha'),('Punjab'),
  ('Rajasthan'),('Sikkim'),('Tamil Nadu'),('Telangana'),('Tripura'),('Uttar Pradesh'),
  ('Uttarakhand'),('West Bengal'),('Delhi'),('Jammu and Kashmir'),('Ladakh'),('Chandigarh'),
  ('Puducherry')
on conflict (name) do nothing;
insert into public.college_types (name) values
  ('Nursing'),('Pharmacy'),('Engineering'),('Medical'),('Management'),('Arts & Science'),('Other')
on conflict (name) do nothing;
insert into public.contact_types (name) values ('College'),('University'),('Institute'),('Library'),('Individual')
on conflict (name) do nothing;
insert into public.sub_categories (contact_type_id, name)
  select t.id, s.name from public.contact_types t
  cross join (values ('Principal'),('Librarian'),('Director'),('Other')) as s(name)
on conflict do nothing;

-- Seed a few cities for the states the old client form offered.
insert into public.cities (state_id, name)
  select s.id, c.city from (values
    ('Delhi','New Delhi'),('Maharashtra','Mumbai'),('Uttar Pradesh','Lucknow')) as c(state, city)
  join public.states s on s.name = c.state
on conflict do nothing;

-- ───────────────────────── Colleges (leads) ─────────────────────────
create table if not exists public.colleges (
  id                uuid primary key default gen_random_uuid(),
  contact_type_id   uuid references public.contact_types(id) on delete set null,
  sub_category_id   uuid references public.sub_categories(id) on delete set null,
  college_type_id   uuid references public.college_types(id) on delete set null,   -- stream
  name              text not null,
  mobile            text not null default '',
  phone             text not null default '',
  email             text not null default '',
  state_id          uuid references public.states(id) on delete set null,
  city_id           uuid references public.cities(id) on delete set null,
  address           text not null default '',
  remarks           text not null default '',
  conversation_type text check (conversation_type in ('Positive','Moderate','Negative','Client')),
  next_follow_up    date,
  client_id         uuid,   -- FK added below, after clients is extended
  created_by        uuid not null default auth.uid() references public.profiles(id),
  created_at        timestamptz not null default now()
);
create index if not exists colleges_scope_idx    on public.colleges (state_id, college_type_id);
create index if not exists colleges_followup_idx on public.colleges (next_follow_up);
create index if not exists colleges_mobile_idx   on public.colleges (mobile);
create index if not exists colleges_email_idx    on public.colleges (lower(email));

create table if not exists public.state_allotments (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  state_id        uuid not null references public.states(id) on delete cascade,
  college_type_id uuid not null references public.college_types(id) on delete cascade,
  created_at      timestamptz not null default now(),
  unique (user_id, state_id, college_type_id)
);

create table if not exists public.call_history (
  id                uuid primary key default gen_random_uuid(),
  college_id        uuid not null references public.colleges(id) on delete cascade,
  call_date         date not null default current_date,
  conversation_type text not null check (conversation_type in ('Positive','Moderate','Negative','Client')),
  conversation      text not null default '',
  next_follow_up    date,
  created_by        uuid not null default auth.uid() references public.profiles(id),
  created_at        timestamptz not null default now()
);
create index if not exists call_history_college_idx on public.call_history (college_id, call_date desc);

-- Each saved call refreshes the college's latest type + next follow-up date.
create or replace function public.apply_call() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.colleges
     set conversation_type = new.conversation_type, next_follow_up = new.next_follow_up
   where id = new.college_id;
  return new;
end $$;
drop trigger if exists call_history_apply on public.call_history;
create trigger call_history_apply after insert on public.call_history
  for each row execute function public.apply_call();

-- ───────────────────────── Clients (extended) ─────────────────────────
alter table public.clients add column if not exists college_id uuid references public.colleges(id) on delete set null;
do $$ begin
  alter table public.colleges add constraint colleges_client_fk
    foreign key (client_id) references public.clients(id) on delete set null;
exception when duplicate_object then null; end $$;

-- ───────────────────────── Journals ─────────────────────────
create table if not exists public.journals (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  issue        text not null default '',
  company_name text not null default '',
  created_at   timestamptz not null default now()
);

-- ───────────────────────── Sales documents ─────────────────────────
create sequence if not exists public.proforma_seq;
create sequence if not exists public.invoice_seq;

create table if not exists public.proforma_invoices (
  id                uuid primary key default gen_random_uuid(),
  proforma_no       text not null unique,
  client_id         uuid not null references public.clients(id),
  doc_date          date not null default current_date,
  due_date          date,
  billing_address   text not null default '',
  gstn              text not null default '',
  subscription_type text not null default 'Online' check (subscription_type in ('Print + Online','Online','Print')),
  period_from       text not null default '',   -- yyyy-mm
  period_to         text not null default '',   -- yyyy-mm
  discount          numeric(12,2) not null default 0,
  gst_percent       numeric(5,2)  not null default 0,
  grand_total       numeric(12,2) not null default 0,
  status            text not null default 'Draft' check (status in ('Draft','Sent','Approved','Rejected','Converted')),
  invoice_id        uuid,
  created_by        uuid not null default auth.uid() references public.profiles(id),
  created_at        timestamptz not null default now()
);
create table if not exists public.proforma_items (
  id          uuid primary key default gen_random_uuid(),
  proforma_id uuid not null references public.proforma_invoices(id) on delete cascade,
  item_name   text not null,
  quantity    numeric(10,2) not null default 1,
  frequency   text not null default '',
  hsn_code    text not null default '4902',
  amount      numeric(12,2) not null default 0
);

create table if not exists public.invoices (
  id                uuid primary key default gen_random_uuid(),
  invoice_no        text not null unique,
  proforma_id       uuid unique references public.proforma_invoices(id) on delete set null,
  client_id         uuid not null references public.clients(id),
  invoice_date      date not null default current_date,
  due_date          date,
  billing_address   text not null default '',
  gstn              text not null default '',
  subscription_type text not null default 'Online' check (subscription_type in ('Print + Online','Online','Print')),
  period_from       text not null default '',
  period_to         text not null default '',
  discount          numeric(12,2) not null default 0,
  gst_percent       numeric(5,2)  not null default 0,
  grand_total       numeric(12,2) not null default 0,
  created_by        uuid not null default auth.uid() references public.profiles(id),
  created_at        timestamptz not null default now()
);
do $$ begin
  alter table public.proforma_invoices add constraint proforma_invoice_fk
    foreign key (invoice_id) references public.invoices(id) on delete set null;
exception when duplicate_object then null; end $$;

create table if not exists public.invoice_items (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices(id) on delete cascade,
  item_name   text not null,
  quantity    numeric(10,2) not null default 1,
  frequency   text not null default '',
  hsn_code    text not null default '4902',
  amount      numeric(12,2) not null default 0
);

create table if not exists public.payments (
  id              uuid primary key default gen_random_uuid(),
  invoice_id      uuid not null references public.invoices(id) on delete cascade,
  receiving_date  date not null default current_date,
  utr_ref         text not null default '',
  amount_received numeric(12,2) not null check (amount_received > 0),
  created_by      uuid not null default auth.uid() references public.profiles(id),
  created_at      timestamptz not null default now()
);
create index if not exists payments_invoice_idx on public.payments (invoice_id);

-- Auto numbering: PI-0001, INV-0001 (sequences, so two users never get the same number).
create or replace function public.set_proforma_no() returns trigger language plpgsql as $$
begin
  if new.proforma_no is null or new.proforma_no = '' then
    new.proforma_no := 'PI-' || lpad(nextval('public.proforma_seq')::text, 4, '0');
  end if;
  return new;
end $$;
drop trigger if exists proforma_no_trg on public.proforma_invoices;
create trigger proforma_no_trg before insert on public.proforma_invoices
  for each row execute function public.set_proforma_no();

create or replace function public.set_invoice_no() returns trigger language plpgsql as $$
begin
  if new.invoice_no is null or new.invoice_no = '' then
    new.invoice_no := 'INV-' || lpad(nextval('public.invoice_seq')::text, 4, '0');
  end if;
  return new;
end $$;
drop trigger if exists invoice_no_trg on public.invoices;
create trigger invoice_no_trg before insert on public.invoices
  for each row execute function public.set_invoice_no();

-- Paid / Due / Status are always derived from payments, so they can never drift.
create or replace view public.invoice_summary with (security_invoker = true) as
  select i.*,
         coalesce(p.paid, 0)                         as amount_received,
         greatest(i.grand_total - coalesce(p.paid, 0), 0) as due,
         case when coalesce(p.paid, 0) <= 0 then 'Unpaid'
              when coalesce(p.paid, 0) >= i.grand_total then 'Paid'
              else 'Partial' end                     as status
    from public.invoices i
    left join (select invoice_id, sum(amount_received) as paid from public.payments group by invoice_id) p
      on p.invoice_id = i.id;

-- Convert a proforma into an invoice in one transaction (copies items, locks the proforma).
create or replace function public.convert_proforma(p_id uuid) returns uuid
language plpgsql security invoker set search_path = public as $$
declare pf public.proforma_invoices; new_id uuid;
begin
  select * into pf from public.proforma_invoices where id = p_id for update;
  if not found then raise exception 'Proforma not found'; end if;
  if pf.invoice_id is not null then return pf.invoice_id; end if;
  insert into public.invoices (invoice_no, proforma_id, client_id, invoice_date, due_date, billing_address, gstn,
        subscription_type, period_from, period_to, discount, gst_percent, grand_total)
    values ('', pf.id, pf.client_id, current_date, pf.due_date, pf.billing_address, pf.gstn,
        pf.subscription_type, pf.period_from, pf.period_to, pf.discount, pf.gst_percent, pf.grand_total)
    returning id into new_id;
  insert into public.invoice_items (invoice_id, item_name, quantity, frequency, hsn_code, amount)
    select new_id, item_name, quantity, frequency, hsn_code, amount from public.proforma_items where proforma_id = p_id;
  update public.proforma_invoices set invoice_id = new_id, status = 'Converted' where id = p_id;
  return new_id;
end $$;

-- ───────────────────────── Row-level security ─────────────────────────
alter table public.states            enable row level security;
alter table public.cities            enable row level security;
alter table public.college_types     enable row level security;
alter table public.contact_types     enable row level security;
alter table public.sub_categories    enable row level security;
alter table public.colleges          enable row level security;
alter table public.state_allotments  enable row level security;
alter table public.call_history      enable row level security;
alter table public.journals          enable row level security;
alter table public.proforma_invoices enable row level security;
alter table public.proforma_items    enable row level security;
alter table public.invoices          enable row level security;
alter table public.invoice_items     enable row level security;
alter table public.payments          enable row level security;

-- Lookups: everyone signed in reads; admins edit. Any user may add a city ("Add City").
drop policy if exists states_read on public.states;
drop policy if exists states_admin on public.states;
create policy states_read  on public.states for select to authenticated using (true);
create policy states_admin on public.states for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists cities_read on public.cities;
drop policy if exists cities_add on public.cities;
drop policy if exists cities_admin on public.cities;
create policy cities_read  on public.cities for select to authenticated using (true);
create policy cities_add   on public.cities for insert to authenticated with check (true);
create policy cities_admin on public.cities for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists college_types_read on public.college_types;
drop policy if exists college_types_admin on public.college_types;
create policy college_types_read  on public.college_types for select to authenticated using (true);
create policy college_types_admin on public.college_types for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists contact_types_read on public.contact_types;
drop policy if exists contact_types_admin on public.contact_types;
create policy contact_types_read  on public.contact_types for select to authenticated using (true);
create policy contact_types_admin on public.contact_types for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists sub_categories_read on public.sub_categories;
drop policy if exists sub_categories_admin on public.sub_categories;
create policy sub_categories_read  on public.sub_categories for select to authenticated using (true);
create policy sub_categories_admin on public.sub_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Allotments: admin manages; a user can read their own rows ("My states").
drop policy if exists allot_read on public.state_allotments;
drop policy if exists allot_admin on public.state_allotments;
create policy allot_read  on public.state_allotments for select to authenticated using (public.is_admin() or user_id = auth.uid());
create policy allot_admin on public.state_allotments for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Colleges: admin sees all; a user sees colleges they created or that fall in an allotted state + type.
create or replace function public.can_see_college(c public.colleges) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or c.created_by = auth.uid() or exists (
    select 1 from public.state_allotments a
     where a.user_id = auth.uid() and a.state_id = c.state_id and a.college_type_id = c.college_type_id);
$$;
drop policy if exists colleges_select on public.colleges;
drop policy if exists colleges_insert on public.colleges;
drop policy if exists colleges_update on public.colleges;
drop policy if exists colleges_delete on public.colleges;
create policy colleges_select on public.colleges for select to authenticated using (public.can_see_college(colleges));
create policy colleges_insert on public.colleges for insert to authenticated with check (created_by = auth.uid());
create policy colleges_update on public.colleges for update to authenticated using (public.can_see_college(colleges)) with check (public.can_see_college(colleges));
create policy colleges_delete on public.colleges for delete to authenticated using (public.is_admin() or created_by = auth.uid());

-- Call history follows the college's visibility.
drop policy if exists call_history_all on public.call_history;
create policy call_history_all on public.call_history for all to authenticated
  using (exists (select 1 from public.colleges c where c.id = college_id))
  with check (exists (select 1 from public.colleges c where c.id = college_id) and created_by = auth.uid());

-- Journals: everyone signed in.
drop policy if exists journals_rw on public.journals;
create policy journals_rw on public.journals for all to authenticated using (true) with check (true);

-- Proformas / invoices: admin all, user own. Child rows follow their parent.
drop policy if exists proforma_rw on public.proforma_invoices;
create policy proforma_rw on public.proforma_invoices for all to authenticated
  using (public.is_admin() or created_by = auth.uid()) with check (public.is_admin() or created_by = auth.uid());
drop policy if exists proforma_items_rw on public.proforma_items;
create policy proforma_items_rw on public.proforma_items for all to authenticated
  using (exists (select 1 from public.proforma_invoices p where p.id = proforma_id))
  with check (exists (select 1 from public.proforma_invoices p where p.id = proforma_id));
drop policy if exists invoices_rw on public.invoices;
create policy invoices_rw on public.invoices for all to authenticated
  using (public.is_admin() or created_by = auth.uid()) with check (public.is_admin() or created_by = auth.uid());
drop policy if exists invoice_items_rw on public.invoice_items;
create policy invoice_items_rw on public.invoice_items for all to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id))
  with check (exists (select 1 from public.invoices i where i.id = invoice_id));
drop policy if exists payments_rw on public.payments;
create policy payments_rw on public.payments for all to authenticated
  using (exists (select 1 from public.invoices i where i.id = invoice_id))
  with check (exists (select 1 from public.invoices i where i.id = invoice_id));

grant select, insert, update, delete on
  public.states, public.cities, public.college_types, public.contact_types, public.sub_categories,
  public.colleges, public.state_allotments, public.call_history, public.journals,
  public.proforma_invoices, public.proforma_items, public.invoices, public.invoice_items, public.payments
  to authenticated;
grant select on public.invoice_summary to authenticated;
grant usage, select on sequence public.proforma_seq, public.invoice_seq to authenticated;

-- ───────────────────────── Migrate old CRM data, then retire old tables ─────────────────────────
do $$
begin
  if to_regclass('public.contacts') is not null and to_regclass('public._legacy_contacts') is null then
    insert into public.cities (name)
      select distinct initcap(trim(city)) from public.contacts where trim(city) <> ''
    on conflict do nothing;

    -- Old "organization" is the college; the person's name is kept in remarks.
    insert into public.colleges (id, name, mobile, email, city_id, remarks, created_by, created_at)
      select c.id, c.organization, c.mobile, c.email,
             (select ci.id from public.cities ci where lower(ci.name) = lower(trim(c.city)) limit 1),
             trim(both ' ·' from concat_ws(' · ', nullif(c.name, ''), nullif(c.source, ''), nullif(c.remarks, ''))),
             c.created_by, c.created_at
        from public.contacts c
    on conflict (id) do nothing;

    if to_regclass('public.follow_ups') is not null then
      insert into public.call_history (college_id, call_date, conversation_type, conversation, next_follow_up, created_by, created_at)
        select f.contact_id, f.created_at::date, 'Moderate', trim(concat_ws(' ', '[' || f.mode || ']', f.notes)),
               case when f.status = 'Pending' then f.due_date end, f.created_by, f.created_at
          from public.follow_ups f order by f.created_at;
      alter table public.follow_ups rename to _legacy_follow_ups;
    end if;
    alter table public.contacts rename to _legacy_contacts;
  end if;
end $$;

-- ───────────────────────── Duplicate check (sees every college, returns only keys) ─────────────────────────
-- RLS hides other users' colleges, so a normal query cannot warn about them. These functions
-- run as the owner but only say "this mobile/email exists" (plus the college name for single checks).
create or replace function public.college_duplicates(p_mobile text, p_email text)
returns table (id uuid, name text) language sql stable security definer set search_path = public as $$
  select c.id, c.name from public.colleges c
   where (coalesce(p_mobile, '') <> '' and c.mobile = p_mobile)
      or (coalesce(p_email, '')  <> '' and lower(c.email) = lower(p_email))
   limit 5;
$$;
create or replace function public.college_dup_keys(p_mobiles text[], p_emails text[])
returns table (mobile text, email text) language sql stable security definer set search_path = public as $$
  select c.mobile, lower(c.email) from public.colleges c
   where c.mobile = any(p_mobiles) or lower(c.email) = any(p_emails);
$$;
grant execute on function public.college_duplicates(text, text), public.college_dup_keys(text[], text[]) to authenticated;
grant execute on function public.convert_proforma(uuid) to authenticated;
