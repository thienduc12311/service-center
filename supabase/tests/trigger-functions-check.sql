-- Fires every row-level UPDATE and DELETE trigger on up to 25 seed rows, each in
-- its own savepoint, and fails on SQLSTATE class 42 (undefined column/table/
-- function). That catches a shared trigger reading a field only some of its
-- tables have, e.g. `old.organization_id` in a guard that also fires on
-- `arrangements`. Business refusals (23xxx, P0001, 22xxx) are expected and
-- ignored. Static plpgsql_check is too noisy here: guards branch on
-- tg_table_name, which it cannot follow. Needs the seed (npm run db:reset).
begin;

do $$
declare
  t record;
  col text;
  problems text := '';
  tried int := 0;
  n int;
  r record;
  fresh tid;
  cols text;
begin
  for t in
    select distinct c.oid::regclass as rel,
      bool_or(tg.tgtype & 8 = 8) as on_delete,
      bool_or(tg.tgtype & 16 = 16) as on_update
    from pg_trigger tg
    join pg_class c on c.oid = tg.tgrelid and c.relkind = 'r'
    join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    join pg_proc p on p.oid = tg.tgfoid
    join pg_language l on l.oid = p.prolang and l.lanname = 'plpgsql'
    where not tg.tgisinternal and tg.tgtype & 1 = 1 -- row-level
    group by c.oid
  loop
    select a.attname into col from pg_attribute a
    where a.attrelid = t.rel and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' and a.attidentity = ''
    order by a.attnum limit 1;
    if t.on_update then
      for r in execute format('select ctid from %s limit 25', t.rel) loop
        begin
          execute format('update %s set %I = %I where ctid = $1', t.rel, col, col) using r.ctid;
          get diagnostics n = row_count;
          tried := tried + n;
          raise sqlstate 'TRGOK';
        exception
          when sqlstate 'TRGOK' then null;
          when others then
            if left(sqlstate, 2) = '42' then problems := problems || format(E'\n  update %s: %s', t.rel, sqlerrm); exit; end if;
        end;
      end loop;
    end if;
    if t.on_delete then
      for r in execute format('select ctid from %s limit 25', t.rel) loop
        begin
          execute format('delete from %s where ctid = $1', t.rel) using r.ctid;
          get diagnostics n = row_count;
          tried := tried + n;
          raise sqlstate 'TRGOK';
        exception
          when sqlstate 'TRGOK' then null;
          when others then
            if left(sqlstate, 2) = '42' then problems := problems || format(E'\n  delete %s: %s', t.rel, sqlerrm); exit; end if;
        end;
      end loop;
    end if;
    -- A clone of a seed row under a new id has no referencing rows, so delete
    -- guards run past their "still referenced" refusals into later branches.
    if t.on_delete and exists (select 1 from pg_attribute where attrelid = t.rel and attname = 'id' and atttypid = 'uuid'::regtype) then
      begin
        select string_agg(quote_ident(attname), ', ' order by attnum) into cols from pg_attribute
        where attrelid = t.rel and attnum > 0 and not attisdropped and attgenerated = '' and attidentity <> 'a';
        execute format('insert into %1$s (%2$s) select %2$s from jsonb_populate_record(null::%1$s, '
          '(select to_jsonb(x) || jsonb_build_object(''id'', gen_random_uuid()) from %1$s x limit 1)) returning ctid', t.rel, cols)
          into fresh;
        if fresh is not null then
          execute format('delete from %s where ctid = $1', t.rel) using fresh;
          get diagnostics n = row_count;
          tried := tried + n;
        end if;
        raise sqlstate 'TRGOK';
      exception
        when sqlstate 'TRGOK' then null;
        when others then
          if left(sqlstate, 2) = '42' then problems := problems || format(E'\n  delete fresh %s: %s', t.rel, sqlerrm); end if;
      end;
    end if;
  end loop;
  if problems <> '' then
    raise exception 'triggers reference fields or objects that do not exist:%', problems;
  end if;
  if tried < 10 then
    raise exception 'only % trigger paths fired on a row; is the seed loaded?', tried;
  end if;
end $$;

select 'trigger-functions-check: every row-level update/delete trigger fired without undefined-object errors' as result;
rollback;
