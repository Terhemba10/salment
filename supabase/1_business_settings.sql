-- Lets profile and business details be saved to the account.
-- Run once in the Supabase SQL editor. Until then the app keeps them in the browser.
alter table public.settings add column if not exists details jsonb;
alter table public.settings drop constraint if exists settings_details_check;
alter table public.settings add constraint settings_details_check check (details is null or pg_column_size(details) < 250000);
notify pgrst, 'reload schema';
