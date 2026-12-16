begin;
create table if not exists public.moon_drawer_recent (
 user_id uuid not null references auth.users(id) on delete cascade,
 drawer_id integer not null check(drawer_id between 1 and 147),
 opened_at timestamptz not null default now()
);
alter table public.moon_drawer_recent enable row level security;
revoke all on public.moon_drawer_recent from public, anon, authenticated;
create index if not exists moon_drawer_recent_idx on public.moon_drawer_recent(user_id,drawer_id,opened_at);
create or replace function public.claim_moon_drawer_repeat(p_drawer integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare n integer; u uuid := auth.uid();
begin
 if not public.has_moon_archive_access() or p_drawer is null or p_drawer not between 1 and 147 then raise exception 'Access denied or invalid drawer'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,0));
 if not public.claim_moon_drawer() then return jsonb_build_object('allowed',false); end if;
 delete from public.moon_drawer_recent where user_id=u and opened_at <= now()-interval '7 days';
 insert into public.moon_drawer_recent(user_id,drawer_id) values(u,p_drawer);
 select count(*) into n from public.moon_drawer_recent where user_id=u and drawer_id=p_drawer and opened_at > now()-interval '7 days';
 return jsonb_build_object('allowed',true,'repeats',n);
end; $$;
revoke all on function public.claim_moon_drawer_repeat(integer) from public,anon,authenticated;
grant execute on function public.claim_moon_drawer_repeat(integer) to authenticated;
commit;
notify pgrst, 'reload schema';
