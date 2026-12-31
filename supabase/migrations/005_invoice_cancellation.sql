-- Invoice cancellation (005). Applied after 004.
-- A cancelled invoice keeps its number (GST requires the series to stay on record), is frozen for good,
-- needs a reason, and cannot be cancelled once a payment exists.
alter table public.invoices
  add column if not exists cancelled_at  timestamptz,
  add column if not exists cancelled_by  uuid references public.profiles(id),
  add column if not exists cancel_reason text not null default '';

-- The view is rebuilt so it picks up the new columns and can report 'Cancelled'.
drop view if exists public.invoice_summary;
create view public.invoice_summary with (security_invoker = true) as
  select i.*,
         coalesce(p.paid, 0) as amount_received,
         case when i.cancelled_at is not null then 0
              else greatest(i.grand_total - coalesce(p.paid, 0), 0) end as due,
         case when i.cancelled_at is not null then 'Cancelled'
              when coalesce(p.paid, 0) <= 0 then 'Unpaid'
              when coalesce(p.paid, 0) >= i.grand_total then 'Paid'
              else 'Partial' end as status
    from public.invoices i
    left join (select invoice_id, sum(amount_received) as paid from public.payments group by invoice_id) p
      on p.invoice_id = i.id;
grant select on public.invoice_summary to authenticated;

create or replace function public.invoices_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.cancelled_at := null; new.cancelled_by := null; new.cancel_reason := '';
    return new;
  end if;
  if old.cancelled_at is not null then
    raise exception 'Invoice % is cancelled and cannot be changed', old.invoice_no;
  end if;
  if new.cancelled_at is not null then
    if btrim(coalesce(new.cancel_reason, '')) = '' then raise exception 'A reason is required to cancel an invoice'; end if;
    if exists (select 1 from public.payments where invoice_id = old.id) then
      raise exception 'Invoice % has payments recorded and cannot be cancelled', old.invoice_no;
    end if;
    new.cancelled_at := now();
    new.cancelled_by := auth.uid();
  else
    new.cancelled_by := null; new.cancel_reason := '';
  end if;
  return new;
end $$;
drop trigger if exists invoices_guard_trg on public.invoices;
create trigger invoices_guard_trg before insert or update on public.invoices
  for each row execute function public.invoices_guard();

create or replace function public.cancelled_child_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare iid uuid := coalesce(new.invoice_id, old.invoice_id);
begin
  if exists (select 1 from public.invoices where id = iid and cancelled_at is not null) then
    raise exception 'This invoice is cancelled; its items and payments cannot be changed';
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists payments_cancel_guard on public.payments;
create trigger payments_cancel_guard before insert or update or delete on public.payments
  for each row execute function public.cancelled_child_guard();
drop trigger if exists items_cancel_guard on public.invoice_items;
create trigger items_cancel_guard before insert or update or delete on public.invoice_items
  for each row execute function public.cancelled_child_guard();

revoke execute on function public.invoices_guard(), public.cancelled_child_guard() from public, anon, authenticated;
