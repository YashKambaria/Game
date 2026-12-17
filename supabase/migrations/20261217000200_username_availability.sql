begin;

-- profiles_username_ci from 20261217000100 is the atomic arbiter on UPDATE.
-- Keep the privileged lookup outside the exposed Data API schemas.
create schema if not exists wildmorph_private;
revoke all on schema wildmorph_private from public, anon;
grant usage on schema wildmorph_private to authenticated;

create function wildmorph_private.name_free(candidate text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select case
    when auth.uid() is not null and auth.jwt()->>'is_anonymous' = 'false'
      and candidate ~ '^[A-Za-z0-9_]{3,20}$'
    then not exists (
      select 1 from public.profiles
      where lower(username) = lower(candidate) and account_id <> auth.uid()
    )
    else false end;
$$;
revoke all on function wildmorph_private.name_free(text) from public, anon, authenticated;
grant execute on function wildmorph_private.name_free(text) to authenticated;

create function public.username_available(candidate text)
returns boolean language sql stable security invoker set search_path = ''
as $$ select wildmorph_private.name_free(candidate); $$;
revoke all on function public.username_available(text) from public, anon, authenticated;
grant execute on function public.username_available(text) to authenticated;
commit;
