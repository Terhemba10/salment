-- Users who turned on two-factor sign-in can only reach their data after entering a code (aal2).
-- Users without it are not affected. Run once in the Supabase SQL editor, after testing 2FA in the app.
-- If a table is added later, give it the same policy.
--
-- Signed-in users may not read auth.mfa_factors themselves, so a function does the one check for them.
-- It is kept in a schema the API does not expose and only answers about the caller.
begin;

create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.has_verified_factor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified');
$$;
revoke all on function private.has_verified_factor() from public, anon;
grant execute on function private.has_verified_factor() to authenticated;

drop policy if exists "require aal2 with 2FA" on public.records;
create policy "require aal2 with 2FA" on public.records as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()))
  with check ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()));

drop policy if exists "require aal2 with 2FA" on public.settings;
create policy "require aal2 with 2FA" on public.settings as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()))
  with check ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()));

drop policy if exists "require aal2 with 2FA" on public.chats;
create policy "require aal2 with 2FA" on public.chats as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()))
  with check ((select auth.jwt() ->> 'aal') = 'aal2' or not (select private.has_verified_factor()));

commit;

-- To undo: drop policy "require aal2 with 2FA" on public.records; (and the same for settings and chats)
