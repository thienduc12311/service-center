delete from public.arrangements where id = pg_temp.fx('arr');
do $$ begin
  if not exists (select 1 from public.songbook_items where song_id = pg_temp.fx('song') and arrangement_id is null) then
    raise exception 'B1 deleting the arrangement removed the song from the book'; end if;
end $$;
delete from public.songbook_items where song_id = pg_temp.fx('song');
delete from public.songs where id = pg_temp.fx('song');
delete from public.songbooks where id = pg_temp.fx('book2');
delete from public.songs where id = pg_temp.fx('song2');
do $$ begin
  if exists (select 1 from public.songs where id in (pg_temp.fx('song'), pg_temp.fx('song2'))) then raise exception 'B2 an unlisted song could not be deleted'; end if;
end $$;
