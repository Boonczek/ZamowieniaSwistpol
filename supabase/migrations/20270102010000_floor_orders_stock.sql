-- Tartak Świstpol: rozszerzenie hali — priorytet, termin, próg magazynu, wymiar drewna.
-- Bezpieczne do wklejenia w Supabase SQL Editor. Nie usuwa danych.
-- Uruchom PO migracji 20270102000000_init_profiles_warehouse.sql.

alter table public.orders
  add column if not exists priority text not null default 'normalny';

alter table public.orders
  add column if not exists due_date date;

alter table public.warehouse_items
  add column if not exists min_threshold numeric(12, 3) not null default 0;

alter table public.warehouse_items
  add column if not exists dimension text;

alter table public.order_items
  add column if not exists dimension text;

update public.warehouse_items
set dimension = name
where dimension is null or btrim(dimension) = '';

update public.order_items
set dimension = description
where dimension is null or btrim(dimension) = '';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'orders_priority_check'
  ) then
    alter table public.orders
      add constraint orders_priority_check
      check (priority in ('pilny', 'normalny'));
  end if;
end
$$;

create index if not exists orders_priority_due_idx
  on public.orders (priority, due_date);

create index if not exists orders_status_idx
  on public.orders (status);

create index if not exists warehouse_items_dimension_idx
  on public.warehouse_items (dimension);

create index if not exists warehouse_items_quantity_threshold_idx
  on public.warehouse_items (quantity, min_threshold);

create index if not exists change_history_created_at_idx
  on public.change_history (created_at desc);

create index if not exists change_history_entity_type_idx
  on public.change_history (entity_type);

-- Personel hali musi widzieć imiona w historii zmian.
drop policy if exists profiles_select_staff on public.profiles;
create policy profiles_select_staff
on public.profiles
for select
to authenticated
using (public.is_staff());

-- Pracownik nadal zmienia wyłącznie ilość. Nowe kolumny są zablokowane.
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
     or new.notes is distinct from old.notes
     or new.min_threshold is distinct from old.min_threshold
     or new.dimension is distinct from old.dimension then
    raise exception 'Pracownik może zmieniać tylko ilość';
  end if;

  if new.quantity < 0 then
    raise exception 'Stan magazynowy nie może być ujemny';
  end if;

  return new;
end;
$$;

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
     or new.quantity is distinct from old.quantity
     or new.dimension is distinct from old.dimension then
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

create or replace function public.mark_order_in_progress(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'Brak uprawnień';
  end if;

  update public.orders
  set status = 'in_progress'
  where id = p_order_id
    and status = 'new';
end;
$$;

create or replace function public.complete_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_open integer;
  v_number text;
begin
  if not public.is_staff() then
    raise exception 'Brak uprawnień';
  end if;

  select count(*) into v_open
  from public.order_items
  where order_id = p_order_id
    and is_done = false;

  if v_open > 0 then
    raise exception 'Nie wszystkie pozycje są wykonane';
  end if;

  if not exists (
    select 1 from public.order_items where order_id = p_order_id
  ) then
    raise exception 'Zamówienie nie ma pozycji';
  end if;

  update public.orders
  set status = 'completed'
  where id = p_order_id
    and status in ('new', 'in_progress')
  returning order_number into v_number;

  if v_number is null then
    raise exception 'Nie można oznaczyć tego zamówienia jako gotowe';
  end if;

  insert into public.change_history (actor_id, entity_type, entity_id, action, details)
  values (
    auth.uid(),
    'order',
    p_order_id,
    'order_completed',
    jsonb_build_object('order_number', v_number)
  );
end;
$$;

revoke all on function public.mark_order_in_progress(uuid) from public;
revoke all on function public.complete_order(uuid) from public;
grant execute on function public.mark_order_in_progress(uuid) to authenticated;
grant execute on function public.complete_order(uuid) to authenticated;
