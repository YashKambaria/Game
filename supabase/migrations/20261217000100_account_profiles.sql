begin;

create table public.profiles (
  account_id uuid primary key references auth.users(id) on delete cascade,
  player_id uuid not null unique default gen_random_uuid(),
  username text not null default ('Ranger_' || left(replace(gen_random_uuid()::text, '-', ''), 13))
    check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  avatar text not null default 'human' check (avatar in ('human','rabbit','wolf','eagle'))
);
create unique index profiles_username_ci on public.profiles (lower(username));

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, update (username, avatar) on public.profiles to authenticated;

create policy own_profile_read on public.profiles for select to authenticated
  using ((select auth.uid()) = account_id and (select auth.jwt()->>'is_anonymous') = 'false');
create policy own_profile_edit on public.profiles for update to authenticated
  using ((select auth.uid()) = account_id and (select auth.jwt()->>'is_anonymous') = 'false')
  with check ((select auth.uid()) = account_id and (select auth.jwt()->>'is_anonymous') = 'false');

-- Never use signup metadata for identity, permissions or uniqueness.
create function public.wildmorph_new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (account_id) values (new.id);
  return new;
end;
$$;
revoke execute on function public.wildmorph_new_profile() from public, anon, authenticated;
create trigger wildmorph_profile after insert on auth.users
  for each row execute function public.wildmorph_new_profile();

insert into public.profiles (account_id) select id from auth.users on conflict (account_id) do nothing;
commit;
