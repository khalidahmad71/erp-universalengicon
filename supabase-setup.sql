-- =====================================================================
-- UEPL ERP — Supabase security + Leads setup
-- Written for this project after checking its live policies (19 Dec 2026).
-- Safe to run again.  Rollback: supabase-rollback.sql
-- =====================================================================
begin;

-- ---------- 1. Leads & CRM tables ----------
create table if not exists public.crm_leads (
  id              uuid primary key default gen_random_uuid(),
  lead_no         text unique not null,
  name            text not null,
  phone           text not null,
  email           text,
  source          text default 'Walk-in',
  project_name    text,
  requirement     text,
  budget          text,
  stage           text not null default 'NEW'
                  check (stage in ('NEW','CONTACTED','SITE_VISIT','NEGOTIATION','BOOKED','LOST')),
  owner_email     text,
  owner_name      text,
  next_follow_up  date,
  lost_reason     text,
  notes           text,
  created_by      text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz
);
create index if not exists crm_leads_phone_idx  on public.crm_leads (phone);
create index if not exists crm_leads_follow_idx on public.crm_leads (next_follow_up);

create table if not exists public.crm_lead_activities (
  id             uuid primary key default gen_random_uuid(),
  lead_id        uuid not null references public.crm_leads(id) on delete cascade,
  activity_type  text not null,
  note           text not null,
  done_by        text,
  created_at     timestamptz not null default now()
);
create index if not exists crm_lead_activities_lead_idx on public.crm_lead_activities (lead_id);
grant select, insert, update, delete on public.crm_leads, public.crm_lead_activities to authenticated, service_role;

-- ---------- 2. Tables that had RLS switched OFF -> staff only ----------
do $$
declare t record;
begin
  for t in
    select c.relname as tbl
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and (not c.relrowsecurity or c.relname in ('crm_leads','crm_lead_activities'))
      and c.relname not in ('enterprise_users')
  loop
    execute format('alter table public.%I enable row level security', t.tbl);
    execute format('drop policy if exists erp_staff_all on public.%I', t.tbl);
    execute format('create policy erp_staff_all on public.%I for all to authenticated using (true) with check (true)', t.tbl);
  end loop;
end $$;

-- ---------- 3. Nobody can change roles from the browser ----------
-- (profiles_update_all let ANYONE, even without login, set role = 'MD')
drop policy if exists profiles_update_all on public.profiles;
drop policy if exists profiles_insert_all on public.profiles;
-- profiles are written only by the server (IT provisioning, service key) and
-- by the sign-up trigger (security definer), neither needs these policies.

-- Old login table with stored passwords: closed to the browser completely
drop policy if exists erp_insert_policy        on public.enterprise_users;
drop policy if exists erp_select_insert_update on public.enterprise_users;
drop policy if exists erp_update_policy        on public.enterprise_users;
drop policy if exists "Admin Only Delete Ops"     on public.enterprise_users;
drop policy if exists "Admin SiteEng Insert Ops"  on public.enterprise_users;
drop policy if exists "Admin SiteEng Update Ops"  on public.enterprise_users;
drop policy if exists "Staff Read Ops"            on public.enterprise_users;

-- Old role tables: remove the "anyone can write" policies, keep the admin ones
drop policy if exists erp_insert_policy        on public.user_profiles;
drop policy if exists erp_select_insert_update on public.user_profiles;
drop policy if exists erp_update_policy        on public.user_profiles;

-- ---------- 4. Anonymous visitors (anon key in the website code) ----------
-- Take away every table / view right from anon. Logged-in staff
-- ("authenticated") and the server ("service_role") are not affected.
revoke all on all tables in schema public from anon;
-- the public website contact form may still submit an enquiry
grant insert on public.website_enquiries to anon;

-- Database functions: anon could call money-posting functions directly
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;

-- Same rules for tables / functions created in future
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema public grant execute on functions to authenticated, service_role;

commit;
