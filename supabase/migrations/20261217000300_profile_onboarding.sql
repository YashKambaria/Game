begin;

-- Existing customized profiles keep their IDs, avatars and names. The old
-- signup trigger generated Ranger_ followed by 13 lowercase hex digits.
alter table public.profiles add column profile_complete boolean not null default false;
update public.profiles set profile_complete = true
where username !~ '^Ranger_[a-f0-9]{13}$' or avatar <> 'human';

create function wildmorph_private.complete_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.profile_complete := true;
  return new;
end;
$$;
revoke all on function wildmorph_private.complete_profile() from public, anon, authenticated;
create trigger wildmorph_complete_profile before update of username, avatar on public.profiles
  for each row execute function wildmorph_private.complete_profile();

-- Repair a missing row without granting INSERT or taking an ID from the caller.
create function wildmorph_private.ensure_profile() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (auth.jwt()->>'is_anonymous') is distinct from 'false' then
    raise insufficient_privilege;
  end if;
  insert into public.profiles (account_id) values (auth.uid())
    on conflict (account_id) do nothing;
end;
$$;
revoke all on function wildmorph_private.ensure_profile() from public, anon, authenticated;
grant execute on function wildmorph_private.ensure_profile() to authenticated;
create function public.ensure_profile() returns void
language sql security invoker set search_path = ''
as $$ select wildmorph_private.ensure_profile(); $$;
revoke all on function public.ensure_profile() from public, anon, authenticated;
grant execute on function public.ensure_profile() to authenticated;

commit;
