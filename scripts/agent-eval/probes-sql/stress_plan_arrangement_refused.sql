do $$ begin
  begin
    delete from public.arrangements where id = pg_temp.fx('arr3');
    raise exception 'S2 an arrangement used in a plan was deleted';
  exception when foreign_key_violation then null; end;
end $$;
