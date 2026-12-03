do $$ begin
  begin
    delete from public.songs where id = pg_temp.fx('song');
    raise exception 'A1 a song in a songbook was deleted';
  exception when foreign_key_violation then null; end;
  if not exists (select 1 from public.songbook_items where song_id = pg_temp.fx('song')) then raise exception 'A2 the songbook lost the song'; end if;
end $$;
