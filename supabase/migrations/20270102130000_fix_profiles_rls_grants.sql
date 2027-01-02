-- Tartak Świstpol: poprawka odczytu własnego profilu po logowaniu.
-- Bezpieczne do wklejenia w Supabase SQL Editor. Nie usuwa danych.
-- Uruchom po wcześniejszych migracjach.

grant usage on schema public to authenticated;

grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.warehouse_items to authenticated;
grant select, insert, update, delete on table public.orders to authenticated;
grant select, insert, update, delete on table public.order_items to authenticated;
grant select, insert, update, delete on table public.change_history to authenticated;

create or replace function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'manager'
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('manager', 'worker')
  );
$$;

create or replace function public.get_my_profile()
returns table (
  id uuid,
  email text,
  full_name text,
  role public.user_role
)
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select p.id, p.email, p.full_name, p.role
  from public.profiles p
  where p.id = auth.uid();
$$;

revoke all on function public.is_manager() from public;
revoke all on function public.is_staff() from public;
revoke all on function public.get_my_profile() from public;
grant execute on function public.is_manager() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.get_my_profile() to authenticated;

alter table public.profiles enable row level security;

-- Własny profil musi dać się odczytać bez wywoływania funkcji na tej samej tabeli.
drop policy if exists profiles_select_own_or_manager on public.profiles;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
on public.profiles
for select
to authenticated
using (id = auth.uid());

drop policy if exists profiles_select_staff on public.profiles;
create policy profiles_select_staff
on public.profiles
for select
to authenticated
using (public.is_staff());

drop policy if exists profiles_update_manager on public.profiles;
create policy profiles_update_manager
on public.profiles
for update
to authenticated
using (public.is_manager())
with check (public.is_manager());
