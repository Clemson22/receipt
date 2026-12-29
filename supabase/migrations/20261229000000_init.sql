-- Початкова схема: шаблони та історія чеків.
-- Ідемпотентна: застосовується через `supabase db push --remote` або вставкою в SQL Editor.

-- 1. Таблиці
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  data jsonb not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  number text not null,
  customer_name text not null default '',
  total numeric(12, 2) not null default 0,
  prepayment numeric(12, 2) not null default 0,
  due numeric(12, 2) not null default 0,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Обмеження цілісності даних
alter table public.templates drop constraint if exists templates_name_check;
alter table public.templates
  add constraint templates_name_check
  check (char_length(btrim(name)) between 1 and 80);

alter table public.templates drop constraint if exists templates_data_check;
alter table public.templates
  add constraint templates_data_check
  check (jsonb_typeof(data) = 'object');

alter table public.receipts drop constraint if exists receipts_number_check;
alter table public.receipts
  add constraint receipts_number_check
  check (char_length(btrim(number)) between 1 and 32);

alter table public.receipts drop constraint if exists receipts_customer_name_check;
alter table public.receipts
  add constraint receipts_customer_name_check
  check (char_length(customer_name) <= 200);

alter table public.receipts drop constraint if exists receipts_amounts_check;
alter table public.receipts
  add constraint receipts_amounts_check
  check (
    total >= 0
    and prepayment >= 0
    and due >= 0
    and due <= total
  );

alter table public.receipts drop constraint if exists receipts_data_check;
alter table public.receipts
  add constraint receipts_data_check
  check (jsonb_typeof(data) = 'object');

-- 3. Індекси: вибірки за користувачем, унікальність номера чека
--    та єдиний стандартний шаблон на користувача
create index if not exists templates_user_idx on public.templates (user_id);
create index if not exists receipts_user_idx on public.receipts (user_id, created_at desc);
create unique index if not exists receipts_user_number_uidx on public.receipts (user_id, number);
create unique index if not exists templates_one_default_uidx on public.templates (user_id) where is_default;

-- 4. updated_at завжди виставляє сервер
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.touch_updated_at() from public, anon, authenticated;

drop trigger if exists templates_touch_updated_at on public.templates;
create trigger templates_touch_updated_at
  before update on public.templates
  for each row execute function public.touch_updated_at();

drop trigger if exists receipts_touch_updated_at on public.receipts;
create trigger receipts_touch_updated_at
  before update on public.receipts
  for each row execute function public.touch_updated_at();

-- 5. RLS: кожен користувач бачить і змінює лише свої рядки
alter table public.templates enable row level security;
alter table public.receipts enable row level security;

drop policy if exists "templates own rows" on public.templates;
create policy "templates own rows" on public.templates
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "receipts own rows" on public.receipts;
create policy "receipts own rows" on public.receipts
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. Права: лише authenticated, анонімний ключ без доступу до таблиць
revoke all on table public.templates from public, anon;
revoke all on table public.receipts from public, anon;
grant select, insert, update, delete on table public.templates to authenticated;
grant select, insert, update, delete on table public.receipts to authenticated;
