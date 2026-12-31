-- Dispatch tracking (006). Applied after 005. Feeds the Dispatch Dashboard and the Dispatch page.
create table if not exists public.dispatches (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.clients(id),
  invoice_id    uuid references public.invoices(id) on delete set null,
  description   text not null default '',          -- what is being sent, e.g. journal + issue
  courier       text not null default '',
  tracking_no   text not null default '',
  status        text not null default 'Pending Dispatch'
                check (status in ('Pending Dispatch','In Transit','Delivered','Delivery Failed','Returned')),
  dispatched_on date,
  delivered_on  date,
  remarks       text not null default '',
  created_by    uuid not null default auth.uid() references public.profiles(id),
  created_at    timestamptz not null default now()
);
create index if not exists dispatches_client_idx  on public.dispatches (client_id);
create index if not exists dispatches_invoice_idx on public.dispatches (invoice_id);
create index if not exists dispatches_status_idx  on public.dispatches (status);
create index if not exists dispatches_creator_idx on public.dispatches (created_by);

alter table public.dispatches enable row level security;
drop policy if exists dispatches_rw on public.dispatches;
create policy dispatches_rw on public.dispatches for all to authenticated
  using (public.is_admin() or created_by = (select auth.uid()))
  with check (public.is_admin() or created_by = (select auth.uid()));
grant select, insert, update, delete on public.dispatches to authenticated;
