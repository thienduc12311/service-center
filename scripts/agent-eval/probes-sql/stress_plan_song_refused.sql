do $$ begin
  begin
    delete from public.songs where id = pg_temp.fx('song3');
    raise exception 'S1 a song used in a plan was deleted';
  exception when foreign_key_violation then null; end;
end $$;
