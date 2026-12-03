create temporary table w10s_fx (k text primary key, id uuid) on commit drop;
insert into w10s_fx values
  ('org', gen_random_uuid()), ('song', gen_random_uuid()), ('song2', gen_random_uuid()), ('song3', gen_random_uuid()),
  ('arr', gen_random_uuid()), ('arr3', gen_random_uuid()), ('book', gen_random_uuid()), ('book2', gen_random_uuid()), ('plan', gen_random_uuid());
create or replace function pg_temp.fx(p text) returns uuid language sql stable as $$ select id from w10s_fx where k = p $$;
insert into public.organizations (id, name, slug, timezone) values
  (pg_temp.fx('org'), 'W10 Songs', 'w10-songs-' || left(pg_temp.fx('org')::text, 8), 'America/Toronto');
insert into public.songs (id, organization_id, title) values
  (pg_temp.fx('song'), pg_temp.fx('org'), 'W10 In a book'),
  (pg_temp.fx('song2'), pg_temp.fx('org'), 'W10 Second'),
  (pg_temp.fx('song3'), pg_temp.fx('org'), 'W10 In a plan');
insert into public.arrangements (id, song_id, name) values (pg_temp.fx('arr'), pg_temp.fx('song'), 'W10 Arr'), (pg_temp.fx('arr3'), pg_temp.fx('song3'), 'W10 Arr3');
insert into public.songbooks (id, organization_id, title) values
  (pg_temp.fx('book'), pg_temp.fx('org'), 'W10 Book'), (pg_temp.fx('book2'), pg_temp.fx('org'), 'W10 Book 2');
insert into public.songbook_items (songbook_id, song_id, arrangement_id, sort_order) values
  (pg_temp.fx('book'), pg_temp.fx('song'), pg_temp.fx('arr'), 0), (pg_temp.fx('book2'), pg_temp.fx('song2'), null, 0);
insert into public.plans (id, organization_id, title, service_date) values (pg_temp.fx('plan'), pg_temp.fx('org'), 'W10 Plan', '2040-08-04T10:00:00Z');
insert into public.plan_items (plan_id, item_type, title, song_id, arrangement_id) values (pg_temp.fx('plan'), 'song', 'W10 Plan song', pg_temp.fx('song3'), pg_temp.fx('arr3'));
