-- Lets signed-in accounts save tasks, products, invoices and expenses.
-- Run once in the Supabase SQL editor. Until then the app keeps working, and those four pages
-- tell signed-in users that they cannot save yet.
--
-- No table is added: the new records live in public.records, so its existing row level security
-- (own records only, and the two-factor rule of 2_require_2fa.sql if applied) covers them too.
begin;

alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check
  check (kind in ('customer', 'contact', 'deal', 'task', 'product', 'invoice', 'expense'));

-- One invoice number per account.
create unique index if not exists records_invoice_number
  on public.records (user_id, lower(body ->> 'name')) where kind = 'invoice';

-- The app asks this to know that the lines above have been run.
create or replace function public.salment_records_version()
returns integer
language sql
stable
set search_path = ''
as $$ select 3 $$;
revoke all on function public.salment_records_version() from public, anon;
grant execute on function public.salment_records_version() to authenticated;

commit;
notify pgrst, 'reload schema';
