-- Undo supabase-setup.sql (restores the permissions as they were on 19 Dec 2026).
-- Leads tables and their data are kept.
begin;
grant all on all tables in schema public to anon;
grant execute on all functions in schema public to public, anon;
alter default privileges in schema public grant all on tables to anon;
alter default privileges in schema public grant execute on functions to public, anon;

create policy profiles_insert_all on public.profiles for insert to anon, authenticated with check (true);
create policy profiles_update_all on public.profiles for update to anon, authenticated using (true) with check (true);

create policy "Admin Only Delete Ops" on public.enterprise_users for delete using (get_user_role() = 'admin');
create policy "Admin SiteEng Insert Ops" on public.enterprise_users for insert with check (get_user_role() = any (array['admin','site_engineer']));
create policy "Admin SiteEng Update Ops" on public.enterprise_users for update using (get_user_role() = any (array['admin','site_engineer']));
create policy "Staff Read Ops" on public.enterprise_users for select using (get_user_role() = any (array['admin','site_engineer','accountant']));
create policy erp_insert_policy on public.enterprise_users for insert to anon, authenticated with check (true);
create policy erp_select_insert_update on public.enterprise_users for select to anon, authenticated using (true);
create policy erp_update_policy on public.enterprise_users for update to anon, authenticated using (true) with check (true);

create policy erp_insert_policy on public.user_profiles for insert to anon, authenticated with check (true);
create policy erp_select_insert_update on public.user_profiles for select to anon, authenticated using (true);
create policy erp_update_policy on public.user_profiles for update to anon, authenticated using (true) with check (true);

-- tables that had RLS off before: employee_attendance, employee_leave_balances,
-- employee_site_transfers, employees, leave_requests, password_reset_requests,
-- rera_escrow_withdrawals
do $$ declare t text; begin
  foreach t in array array['employee_attendance','employee_leave_balances','employee_site_transfers','employees','leave_requests','password_reset_requests','rera_escrow_withdrawals'] loop
    if to_regclass('public.'||t) is not null then
      execute format('drop policy if exists erp_staff_all on public.%I', t);
      execute format('alter table public.%I disable row level security', t);
    end if;
  end loop;
end $$;
commit;
