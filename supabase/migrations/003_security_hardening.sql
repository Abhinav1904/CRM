-- Security hardening (003). Applied to the project after 002.
-- Functions called by the app or by RLS policies: signed-in users keep EXECUTE; anon / PUBLIC lose it.
revoke execute on function public.college_duplicates(text, text) from public, anon;
revoke execute on function public.college_dup_keys(text[], text[]) from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.can_see_college(public.colleges) from public, anon;
revoke execute on function public.convert_proforma(uuid) from public, anon;
-- RLS policies call these as the signed-in user, so they must stay executable by `authenticated`.
grant execute on function public.is_admin() to authenticated;
grant execute on function public.can_see_college(public.colleges) to authenticated;
grant execute on function public.college_duplicates(text, text), public.college_dup_keys(text[], text[]) to authenticated;
grant execute on function public.convert_proforma(uuid) to authenticated;

-- Trigger-only functions: triggers fire without EXECUTE, so nobody needs to call them over RPC.
revoke execute on function public.apply_call() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- Pin search_path on the numbering triggers.
alter function public.set_proforma_no() set search_path = public;
alter function public.set_invoice_no() set search_path = public;
