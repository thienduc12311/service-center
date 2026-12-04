begin;
create temp table res(u uuid, a int, b int, diff int);
do $$
declare r record; a int; b int; d int;
begin
 for r in select distinct m.user_id u from organization_members m where m.status='active' and m.organization_id in (select id from organizations where slug like 'qa-20261204-%' or slug like 'qa-w10-%' ) limit 80 loop
  perform set_config('request.jwt.claims', json_build_object('sub',r.u,'role','authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into a from public.assignments;
  select count(*) into b from private.my_visible_assignment_ids();
  select count(*) into d from (select id from public.assignments except select private.my_visible_assignment_ids()) x;
  execute 'reset role';
  insert into res values (r.u,a,b,d);
 end loop;
end $$;
select count(*) users, sum(a) rls_rows, sum(b) fn_rows, count(*) filter (where a<>b or diff>0) mismatch from res;
select u,a,b,diff from res where a<>b or diff>0 limit 5;
rollback;
