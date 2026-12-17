begin;

-- One inbound-only inbox per Auth subject. No world rows or codes on the wire.
create policy wm_lobby_inbox on realtime.messages for select to authenticated
using (extension='broadcast' and realtime.topic()='wm:inbox:' || auth.uid()::text);

alter table wildmorph_private.worlds add column presence_key uuid not null default gen_random_uuid();

create function wildmorph_private.can_attend(channel text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select from wildmorph_private.memberships m
    join wildmorph_private.worlds w on w.id=m.world_id
    join public.profiles p on p.account_id=m.account_id
    where m.active and m.account_id=auth.uid() and p.profile_complete
      and auth.jwt()->>'is_anonymous'='false'
      and channel='wm:presence:' || w.presence_key::text
  );
$$;
revoke all on function wildmorph_private.can_attend(text) from public,anon;
grant execute on function wildmorph_private.can_attend(text) to authenticated;

create policy wm_presence_read on realtime.messages for select to authenticated
using (extension='presence' and wildmorph_private.can_attend(realtime.topic()));
create policy wm_presence_write on realtime.messages for insert to authenticated
with check (extension='presence' and wildmorph_private.can_attend(realtime.topic()));

-- Keep the original list/command authorization and enrich only its list result.
create or replace function public.world_lobby(op text, target uuid default null, label text default null,
  seats int default null, combat boolean default null, token text default null, subject uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  result:=wildmorph_private.lobby(op,target,label,seats,combat,token,subject);
  if op <> 'list' then return result; end if;
  return (select coalesce(jsonb_agg(item || jsonb_build_object('presenceKey',w.presence_key) order by n),'[]')
    from jsonb_array_elements(result) with ordinality as entries(item,n)
    join wildmorph_private.worlds w on w.id=(item->>'id')::uuid);
end;
$$;
revoke all on function public.world_lobby(text,uuid,text,int,boolean,text,uuid) from public,anon;
grant execute on function public.world_lobby(text,uuid,text,int,boolean,text,uuid) to authenticated;

create function wildmorph_private.signal_lobby() returns trigger
language plpgsql security definer set search_path='' as $$
declare destination uuid; recipient uuid;
begin
  if tg_table_name='worlds' then
    destination:=old.id;
  elsif tg_op='DELETE' then
    destination:=old.world_id;
  else
    destination:=new.world_id;
  end if;

  if tg_table_name='memberships' then
    if tg_op='DELETE' or (tg_op='UPDATE' and not new.active) then
      -- Existing sockets may still hold cached channel permissions. Move
      -- remaining members to a new presence topic and notify the departed user.
      update wildmorph_private.worlds set presence_key=gen_random_uuid() where id=destination;
      perform realtime.send('{}','changed','wm:inbox:' || old.account_id::text,true);
    end if;
  end if;
  for recipient in select account_id from wildmorph_private.memberships
    where world_id=destination and active
  loop
    perform realtime.send('{}','changed','wm:inbox:' || recipient::text,true);
  end loop;
  return null;
end;
$$;
revoke all on function wildmorph_private.signal_lobby() from public,anon,authenticated;
create trigger wm_settings after update of name,capacity,pvp on wildmorph_private.worlds
  for each row execute function wildmorph_private.signal_lobby();
-- Cascade deletion fires the membership trigger for every former member.
create trigger wm_roster after insert or update of active or delete on wildmorph_private.memberships
  for each row execute function wildmorph_private.signal_lobby();
commit;
