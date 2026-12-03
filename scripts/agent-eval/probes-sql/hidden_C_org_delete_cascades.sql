delete from public.plans where id = pg_temp.fx('plan'); -- the original suite has no plan fixture

delete from public.organizations where id = pg_temp.fx('org');
do $$ begin
  if exists (select 1 from public.songbook_items where song_id in (pg_temp.fx('song'), pg_temp.fx('song2')))
     or exists (select 1 from public.songs where id in (pg_temp.fx('song'), pg_temp.fx('song2'), pg_temp.fx('song3'))) then
    raise exception 'C1 deleting the organization left its songs or songbook items'; end if;
end $$;
