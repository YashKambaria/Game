begin;

create table wildmorph_private.worlds (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(account_id) on delete cascade,
  name text not null check (length(name) between 1 and 40 and name !~ '[[:cntrl:]]' and name ~ '[^[:space:]]'),
  capacity integer not null check (capacity between 2 and 50),
  pvp boolean not null default false
);
create index worlds_by_owner on wildmorph_private.worlds(owner_id);

-- Retain the player key across leave/rejoin without retaining access.
create table wildmorph_private.memberships (
  world_id uuid references wildmorph_private.worlds on delete cascade,
  account_id uuid references public.profiles(account_id) on delete cascade,
  player_id uuid not null unique default gen_random_uuid(),
  active boolean not null default true,
  primary key (world_id, account_id)
);
create index memberships_by_account on wildmorph_private.memberships(account_id,active);

create table wildmorph_private.invitations (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references wildmorph_private.worlds on delete cascade,
  digest bytea unique not null,
  created_at timestamptz not null default now()
);
create index invitations_by_world on wildmorph_private.invitations(world_id);

-- Default-deny RLS. Only the scoped function below accesses these tables.
alter table wildmorph_private.worlds enable row level security;
alter table wildmorph_private.memberships enable row level security;
alter table wildmorph_private.invitations enable row level security;
revoke all on wildmorph_private.worlds, wildmorph_private.memberships,
  wildmorph_private.invitations from public, anon, authenticated;

create function wildmorph_private.lobby(op text, target uuid, label text, seats int,
  combat boolean, token text, subject uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  w wildmorph_private.worlds;
  secret text;
  total int;
begin
  if (auth.jwt()->>'is_anonymous') is distinct from 'false' or not exists (
    select 1 from public.profiles p join auth.users u on u.id=p.account_id
    where p.account_id=caller and p.profile_complete and u.email_confirmed_at is not null
  ) then raise exception 'Complete your profile first'; end if;

  if op='list' then
    return (select coalesce(jsonb_agg(jsonb_build_object(
      'id',world.id,'name',world.name,'owner',owner.username,'mine',world.owner_id=caller,
      'capacity',world.capacity,'pvp',world.pvp,'playerId',self.player_id,
      'members',(select jsonb_agg(jsonb_build_object('id',m.player_id,'name',p.username,
        'avatar',p.avatar,'owner',m.account_id=world.owner_id) order by p.username)
        from wildmorph_private.memberships m join public.profiles p using(account_id)
        where m.world_id=world.id and m.active),
      'invites',case when world.owner_id=caller then coalesce((select jsonb_agg(
        jsonb_build_object('id',i.id,'created',i.created_at) order by i.created_at desc)
        from wildmorph_private.invitations i where i.world_id=world.id),'[]') else '[]'::jsonb end
    ) order by world.name,world.id),'[]') from wildmorph_private.memberships self
      join wildmorph_private.worlds world on world.id=self.world_id
      join public.profiles owner on owner.account_id=world.owner_id
      where self.account_id=caller and self.active);
  end if;

  if op='create' then
    insert into wildmorph_private.worlds(owner_id,name,capacity,pvp)
      values(caller,btrim(label),seats,coalesce(combat,false)) returning * into w;
    insert into wildmorph_private.memberships(world_id,account_id) values(w.id,caller);
    return jsonb_build_object('id',w.id);
  end if;

  if op='join' then
    select world_id into target from wildmorph_private.invitations
      where digest=sha256(convert_to(token,'UTF8'));
  end if;
  -- Serialize roster, invite and settings changes. Recheck invitation after waiting.
  select * into w from wildmorph_private.worlds where id=target for update;
  if not found then raise exception 'World or invitation unavailable'; end if;
  select count(*) into total from wildmorph_private.memberships where world_id=w.id and active;
  if op='join' then
    if not exists(select from wildmorph_private.invitations where world_id=w.id
      and digest=sha256(convert_to(token,'UTF8'))) then raise exception 'World or invitation unavailable'; end if;
    if exists(select from wildmorph_private.memberships where world_id=w.id and account_id=caller and active)
      then return jsonb_build_object('id',w.id); end if;
    if total>=w.capacity then raise exception 'World is full'; end if;
    insert into wildmorph_private.memberships(world_id,account_id) values(w.id,caller)
      on conflict(world_id,account_id) do update set active=true;
  elsif op='leave' and w.owner_id<>caller then
    update wildmorph_private.memberships set active=false where world_id=w.id and account_id=caller and active;
    if not found then raise exception 'World or invitation unavailable'; end if;
  elsif w.owner_id<>caller then raise exception 'World or invitation unavailable';
  elsif op='save' then
    if seats<total then raise exception 'Capacity below membership'; end if;
    update wildmorph_private.worlds set name=btrim(label), capacity=seats,pvp=combat where id=w.id;
  elsif op='invite' then
    if (select count(*) from wildmorph_private.invitations where world_id=w.id)>=10
      then raise exception 'Revoke an invitation first'; end if;
    secret:=replace(gen_random_uuid()::text,'-','');
    insert into wildmorph_private.invitations(world_id,digest)
      values(w.id,sha256(convert_to(secret,'UTF8'))) returning id into subject;
    return jsonb_build_object('code',secret,'id',subject);
  elsif op='revoke' then
    delete from wildmorph_private.invitations where world_id=w.id and id=subject;
  elsif op='remove' then
    update wildmorph_private.memberships set active=false
      where world_id=w.id and player_id=subject and account_id<>caller and active;
    if not found then raise exception 'Member unavailable'; end if;
  elsif op='delete' and label=w.name then
    delete from wildmorph_private.worlds where id=w.id;
  else raise exception 'Invalid action or confirmation'; end if;
  return jsonb_build_object('id',w.id);
end;
$$;

create function public.world_lobby(op text, target uuid default null, label text default null,
  seats int default null, combat boolean default null, token text default null, subject uuid default null)
returns jsonb language sql security invoker set search_path = ''
as $$ select wildmorph_private.lobby(op,target,label,seats,combat,token,subject); $$;
revoke all on function wildmorph_private.lobby(text,uuid,text,int,boolean,text,uuid),
  public.world_lobby(text,uuid,text,int,boolean,text,uuid) from public,anon,authenticated;
grant execute on function wildmorph_private.lobby(text,uuid,text,int,boolean,text,uuid),
  public.world_lobby(text,uuid,text,int,boolean,text,uuid) to authenticated;
commit;
