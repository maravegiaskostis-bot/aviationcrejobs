-- Aviation Crew Jobs: logbook email reminders + AI page scan
-- Paste into Supabase > SQL Editor > New query, then press Run (once).
-- It adds new columns and tables only. No flights or documents are deleted.

-- 1) Remember which reminder was last sent for each document (so nobody gets the same email twice)
alter table public.pilot_documents add column if not exists reminded_stage text not null default '';

-- 2) Each pilot's reminder setting (on unless they turn it off)
create table if not exists public.logbook_settings (
  user_id         uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  email_reminders boolean not null default true,
  updated_at      timestamptz default now()
);
alter table public.logbook_settings enable row level security;

drop policy if exists "read own settings" on public.logbook_settings;
create policy "read own settings" on public.logbook_settings
  for select using (auth.uid() = user_id);
drop policy if exists "add own settings" on public.logbook_settings;
create policy "add own settings" on public.logbook_settings
  for insert with check (auth.uid() = user_id);
drop policy if exists "change own settings" on public.logbook_settings;
create policy "change own settings" on public.logbook_settings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3) A count of AI scans per pilot (for the daily limit). Only the website's server writes here.
create table if not exists public.logbook_scans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);
alter table public.logbook_scans enable row level security;
-- (no policies: visitors cannot read or write it; the server uses its secret key)

-- 4) The list of reminders due today, with the pilot's email. Only the server's secret key can call it.
create or replace function public.due_reminders()
returns table (doc_id uuid, email text, kind text, label text, expires_on date, days_left integer, stage text)
language sql security definer set search_path = public as $$
  select d.id, u.email::text, d.kind, d.label, d.expires_on,
         (d.expires_on - current_date)::integer as days_left,
         s.stage
  from public.pilot_documents d
  join auth.users u on u.id = d.user_id
  left join public.logbook_settings ls on ls.user_id = d.user_id
  cross join lateral (
    select case
      when d.expires_on - current_date < 0  then 'expired'
      when d.expires_on - current_date = 0  then '0'
      when d.expires_on - current_date <= 7  then '7'
      when d.expires_on - current_date <= 30 then '30'
      else '60' end as stage
  ) s
  where d.expires_on is not null
    and d.expires_on - current_date between -1 and 60
    and coalesce(ls.email_reminders, true)
    and u.email is not null
    and d.reminded_stage is distinct from (d.expires_on::text || ':' || s.stage);
$$;

revoke all on function public.due_reminders() from public, anon, authenticated;
grant execute on function public.due_reminders() to service_role;
