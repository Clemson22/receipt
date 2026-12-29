-- Роли пользователей и смета (довідник товарів).
-- Ідемпотентна: застосовується через `supabase db push --remote` або вставкою в SQL Editor.

-- 1. Профілі та ролі
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles
  for select to authenticated
  using (auth.uid() = id);

revoke all on table public.profiles from public, anon;
grant select on table public.profiles to authenticated;

-- Автосоздание профиля при регистрации
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Профили для уже существующих пользователей
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- Проверка администратора (используется в RLS и в клиенте)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 2. Смета (довідник товарів)
create table if not exists public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(12, 2) not null default 0,
  unit text not null default 'шт',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.catalog_items drop constraint if exists catalog_items_name_check;
alter table public.catalog_items
  add constraint catalog_items_name_check
  check (char_length(btrim(name)) between 1 and 150);

alter table public.catalog_items drop constraint if exists catalog_items_price_check;
alter table public.catalog_items
  add constraint catalog_items_price_check
  check (price >= 0 and price <= 100000000);

alter table public.catalog_items drop constraint if exists catalog_items_unit_check;
alter table public.catalog_items
  add constraint catalog_items_unit_check
  check (char_length(btrim(unit)) between 1 and 20);

create unique index if not exists catalog_items_name_uidx
  on public.catalog_items (lower(btrim(name)));

drop trigger if exists catalog_items_touch_updated_at on public.catalog_items;
create trigger catalog_items_touch_updated_at
  before update on public.catalog_items
  for each row execute function public.touch_updated_at();

alter table public.catalog_items enable row level security;

drop policy if exists "catalog read for authenticated" on public.catalog_items;
create policy "catalog read for authenticated" on public.catalog_items
  for select to authenticated
  using (true);

drop policy if exists "catalog admin insert" on public.catalog_items;
create policy "catalog admin insert" on public.catalog_items
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "catalog admin update" on public.catalog_items;
create policy "catalog admin update" on public.catalog_items
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "catalog admin delete" on public.catalog_items;
create policy "catalog admin delete" on public.catalog_items
  for delete to authenticated
  using (public.is_admin());

revoke all on table public.catalog_items from public, anon;
grant select, insert, update, delete on table public.catalog_items to authenticated;

-- 3. Стартовые товары из прайс-листа (видеонаблюдение, расходники)
insert into public.catalog_items (name, price, unit) values
  ('Кабель витая пара для внутреннего использования UTP медный', 35, 'м'),
  ('Кабель витая пара для внешнего использования FTP медный', 45, 'м'),
  ('Коннектор RJ45 (интернет коннектор)', 15, 'шт'),
  ('Коннектор питания для камер 5.5*2.5mm', 25, 'шт'),
  ('Бандажная лента для монтажа на столб', 34, 'шт'),
  ('Скрепа для бандажной ленты', 15, 'шт'),
  ('Крюк на столб', 49, 'шт'),
  ('Натяжители кабеля', 250, 'шт'),
  ('Монтажна коробка для камер', 300, 'шт'),
  ('Балуны для аналоговых камер', 150, 'пара'),
  ('Блок питания 12вольт 10 ампер', 700, 'шт'),
  ('Комутатор для камер 8 портовый', 1200, 'шт'),
  ('Комутатор для камер 5 портовый', 900, 'шт'),
  ('PoE Комутатор для камер 4порта 2линка', 2500, 'шт'),
  ('PoE Комутатор 8 порта 2 линка', 3200, 'шт'),
  ('Роутер под сим-карту Cudy Lt500', 3500, 'шт'),
  ('Кабель 220в 2х0.5 медь', 25, 'м')
on conflict do nothing;
