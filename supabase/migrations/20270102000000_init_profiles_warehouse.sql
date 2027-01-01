-- Tartak Świstpol: schemat i RLS dla zamkniętej aplikacji magazynu.
-- Uruchom w Supabase SQL Editor albo przez supabase db push.
-- Rejestracja publiczna musi pozostać wyłączona. Profile zakłada administrator.

create extension if not exists "pgcrypto";

do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('manager', 'worker');
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'order_status') then
    create type public.order_status as enum (
      'new',
      'in_progress',
      'completed',
      'cancelled'
    );
  end if;
end
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role public.user_role not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.warehouse_items (
  id uuid primary key default gen_random_uuid(),
  sku text unique,
  name text not null,
  unit text not null default 'szt',
  quantity numeric(12, 3) not null default 0,
  location text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  status public.order_status not null default 'new',
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  warehouse_item_id uuid references public.warehouse_items (id),
  description text not null,
  quantity numeric(12, 3) not null default 1,
  is_done boolean not null default false,
  done_by uuid references public.profiles (id),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.change_history (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id),
  entity_type text not null,
  entity_id uuid,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists warehouse_items_set_updated_at on public.warehouse_items;
create trigger warehouse_items_set_updated_at
before update on public.warehouse_items
for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

drop trigger if exists order_items_set_updated_at on public.order_items;
create trigger order_items_set_updated_at
before update on public.order_items
for each row execute function public.set_updated_at();

create or replace function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = public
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
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('manager', 'worker')
  );
$$;

revoke all on function public.is_manager() from public;
revoke all on function public.is_staff() from public;
grant execute on function public.is_manager() to authenticated;
grant execute on function public.is_staff() to authenticated;

-- Pracownik może oznaczać pozycję zamówienia jako wykonaną,
-- ale nie może zmieniać pozostałych pól.
create or replace function public.enforce_order_item_worker_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_manager() then
    return new;
  end if;

  if not public.is_staff() then
    raise exception 'Brak uprawnień do zmiany pozycji zamówienia';
  end if;

  if new.order_id is distinct from old.order_id
     or new.warehouse_item_id is distinct from old.warehouse_item_id
     or new.description is distinct from old.description
     or new.quantity is distinct from old.quantity then
    raise exception 'Pracownik może tylko oznaczyć pozycję jako wykonaną';
  end if;

  if new.is_done = true and old.is_done = false then
    new.done_by = auth.uid();
    new.done_at = now();
  end if;

  if new.is_done = false then
    new.done_by = null;
    new.done_at = null;
  end if;

  return new;
end;
$$;

drop trigger if exists order_items_worker_update on public.order_items;
create trigger order_items_worker_update
before update on public.order_items
for each row execute function public.enforce_order_item_worker_update();

-- Pracownik może zmieniać wyłącznie ilość (+1 / -1 w aplikacji).
create or replace function public.enforce_warehouse_worker_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_manager() then
    return new;
  end if;

  if not public.is_staff() then
    raise exception 'Brak uprawnień do zmiany stanu magazynowego';
  end if;

  if new.sku is distinct from old.sku
     or new.name is distinct from old.name
     or new.unit is distinct from old.unit
     or new.location is distinct from old.location
     or new.notes is distinct from old.notes then
    raise exception 'Pracownik może zmieniać tylko ilość';
  end if;

  return new;
end;
$$;

drop trigger if exists warehouse_items_worker_update on public.warehouse_items;
create trigger warehouse_items_worker_update
before update on public.warehouse_items
for each row execute function public.enforce_warehouse_worker_update();

alter table public.profiles enable row level security;
alter table public.warehouse_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.change_history enable row level security;

drop policy if exists profiles_select_own_or_manager on public.profiles;
create policy profiles_select_own_or_manager
on public.profiles
for select
to authenticated
using (id = auth.uid() or public.is_manager());

drop policy if exists profiles_update_manager on public.profiles;
create policy profiles_update_manager
on public.profiles
for update
to authenticated
using (public.is_manager())
with check (public.is_manager());

drop policy if exists warehouse_items_select_staff on public.warehouse_items;
create policy warehouse_items_select_staff
on public.warehouse_items
for select
to authenticated
using (public.is_staff());

drop policy if exists warehouse_items_insert_manager on public.warehouse_items;
create policy warehouse_items_insert_manager
on public.warehouse_items
for insert
to authenticated
with check (public.is_manager());

drop policy if exists warehouse_items_update_staff on public.warehouse_items;
create policy warehouse_items_update_staff
on public.warehouse_items
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists warehouse_items_delete_manager on public.warehouse_items;
create policy warehouse_items_delete_manager
on public.warehouse_items
for delete
to authenticated
using (public.is_manager());

drop policy if exists orders_select_staff on public.orders;
create policy orders_select_staff
on public.orders
for select
to authenticated
using (public.is_staff());

drop policy if exists orders_insert_manager on public.orders;
create policy orders_insert_manager
on public.orders
for insert
to authenticated
with check (public.is_manager());

drop policy if exists orders_update_manager on public.orders;
create policy orders_update_manager
on public.orders
for update
to authenticated
using (public.is_manager())
with check (public.is_manager());

drop policy if exists orders_delete_manager on public.orders;
create policy orders_delete_manager
on public.orders
for delete
to authenticated
using (public.is_manager());

drop policy if exists order_items_select_staff on public.order_items;
create policy order_items_select_staff
on public.order_items
for select
to authenticated
using (public.is_staff());

drop policy if exists order_items_insert_manager on public.order_items;
create policy order_items_insert_manager
on public.order_items
for insert
to authenticated
with check (public.is_manager());

drop policy if exists order_items_update_staff on public.order_items;
create policy order_items_update_staff
on public.order_items
for update
to authenticated
using (public.is_staff())
with check (public.is_staff());

drop policy if exists order_items_delete_manager on public.order_items;
create policy order_items_delete_manager
on public.order_items
for delete
to authenticated
using (public.is_manager());

drop policy if exists change_history_select_staff on public.change_history;
create policy change_history_select_staff
on public.change_history
for select
to authenticated
using (public.is_staff());

drop policy if exists change_history_insert_staff on public.change_history;
create policy change_history_insert_staff
on public.change_history
for insert
to authenticated
with check (public.is_staff() and actor_id = auth.uid());

-- Przykład pierwszego kierownika po utworzeniu użytkownika w Authentication:
-- insert into public.profiles (id, email, full_name, role)
-- values ('USER_UUID', 'kierownik@example.com', 'Kierownik', 'manager');
