-- Ліміт: не більше 5 шаблонів на користувача.
-- Ідемпотентна: застосовується через `supabase db push --remote` або вставкою в SQL Editor.

create or replace function public.enforce_template_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*)
    from public.templates
    where user_id = new.user_id
  ) >= 5 then
    raise exception 'template_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_template_limit() from public, anon, authenticated;

drop trigger if exists templates_limit_check on public.templates;
create trigger templates_limit_check
  before insert on public.templates
  for each row execute function public.enforce_template_limit();
