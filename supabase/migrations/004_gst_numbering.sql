-- GST-style document numbering (004). Applied after 003.
-- PI/2026-27/0001 and INV/2026-27/0001: max 16 chars, restarts every financial year (1 Apr - 31 Mar), gap-free.
create table if not exists public.doc_counters (
  kind    text not null check (kind in ('PI','INV')),
  fy      text not null,
  last_no integer not null default 0,
  primary key (kind, fy)
);
alter table public.doc_counters enable row level security;  -- no policies: only the trigger functions touch it
revoke all on public.doc_counters from anon, authenticated;

create or replace function public.fy_label(d date) returns text
language sql immutable set search_path = public as $$
  select case when extract(month from d) >= 4
              then extract(year from d)::int || '-' || lpad(((extract(year from d)::int + 1) % 100)::text, 2, '0')
              else (extract(year from d)::int - 1) || '-' || lpad((extract(year from d)::int % 100)::text, 2, '0') end;
$$;

-- The counter row stays locked until the saving transaction ends, so numbers stay consecutive:
-- a failed insert rolls the counter back and the number is reused.
create or replace function public.next_doc_no(p_kind text, p_date date) returns text
language plpgsql security definer set search_path = public as $$
declare v_fy text := public.fy_label(coalesce(p_date, current_date)); v_n integer;
begin
  insert into public.doc_counters as dc (kind, fy, last_no) values (p_kind, v_fy, 1)
  on conflict (kind, fy) do update set last_no = dc.last_no + 1
  returning dc.last_no into v_n;
  return p_kind || '/' || v_fy || '/' || lpad(v_n::text, 4, '0');
end $$;

create or replace function public.set_proforma_no() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.proforma_no is null or new.proforma_no = '' then
    new.proforma_no := public.next_doc_no('PI', new.doc_date);
  end if;
  return new;
end $$;

create or replace function public.set_invoice_no() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.invoice_no is null or new.invoice_no = '' then
    new.invoice_no := public.next_doc_no('INV', new.invoice_date);
  end if;
  return new;
end $$;

revoke execute on function public.next_doc_no(text, date), public.set_proforma_no(), public.set_invoice_no() from public, anon, authenticated;
grant execute on function public.fy_label(date) to authenticated;

-- The old sequences (002) are no longer used.
drop sequence if exists public.proforma_seq;
drop sequence if exists public.invoice_seq;
