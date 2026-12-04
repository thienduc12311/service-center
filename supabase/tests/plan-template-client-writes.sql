-- W11-SEC-D1 (= W11-TPL-D2) regression suite (20261204000100_plan_template_client_writes).
-- Fails on the schema before that migration:
--   A. a plans.edit holder cannot move `current_revision` to an arbitrary value
--      through PostgREST — not backwards onto a superseded revision, not past
--      the end of the revisions the template has.
--   B. an archived template is read-only until it is restored: name,
--      description and current_revision all refuse.
--   C. the paths the API uses still work through the trigger:
--      save_plan_template bumps the revision by one, set_plan_template_archived
--      archives and restores, and a restored template saves again.
--   D. renaming a live template directly is still allowed (a plan editor may
--      rename through the API, so this is the same authority, not an escalation).
-- Self-contained fixtures; everything rolls back.
--   docker exec -i supabase_db_service-center psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/plan-template-client-writes.sql
begin;

create temporary table ptw_fx (k text primary key, id uuid) on commit drop;
grant select on ptw_fx to authenticated;

insert into ptw_fx values
  ('org', gen_random_uuid()),
  ('editor', gen_random_uuid()),
  ('type', gen_random_uuid()),
  ('template', gen_random_uuid());

create or replace function pg_temp.fx(p text) returns uuid language sql stable as
  $$ select id from ptw_fx where k = p $$;

create or replace function pg_temp.expect_error(p_sql text, p_state text, p_label text)
returns void language plpgsql as $$
declare v_state text;
begin
  execute p_sql;
  raise exception '%: expected % but it succeeded', p_label, p_state;
exception when others then
  get stacked diagnostics v_state = returned_sqlstate;
  if v_state <> p_state then
    raise exception '%: expected % but got % (%)', p_label, p_state, v_state, sqlerrm;
  end if;
end $$;

create or replace function pg_temp.act_as(p text) returns void language sql as
  $$ select set_config('request.jwt.claims', json_build_object('sub', pg_temp.fx(p), 'role', 'authenticated')::text, true) $$;

create or replace function pg_temp.revision_of() returns integer language sql stable as
  $$ select current_revision from public.plan_templates where id = pg_temp.fx('template') $$;

-- ------------------------------------------------------------- fixtures ---
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values (pg_temp.fx('editor'), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'ptw.editor@example.test', 'x', now(), '{"provider":"email","providers":["email"]}',
        '{"full_name":"Ptw Editor"}'::jsonb, now(), now());

insert into public.organizations (id, name, slug, timezone) values
  (pg_temp.fx('org'), 'Ptw Church', 'ptw-church-' || left(pg_temp.fx('org')::text, 8), 'America/Toronto');
-- An administrator holds plans.edit organization-wide.
insert into public.organization_members (organization_id, user_id, role, status) values
  (pg_temp.fx('org'), pg_temp.fx('editor'), 'admin', 'active');
insert into public.service_types (id, organization_id, name) values
  (pg_temp.fx('type'), pg_temp.fx('org'), 'Ptw Sunday');

-- A template at revision 2, so there is a superseded revision to point back at.
insert into public.plan_templates (id, organization_id, service_type_id, kind, name, current_revision, created_by, updated_by)
values (pg_temp.fx('template'), pg_temp.fx('org'), pg_temp.fx('type'), 'plan', 'Ptw Order', 2,
        pg_temp.fx('editor'), pg_temp.fx('editor'));
insert into public.plan_template_revisions (template_id, organization_id, revision, content, created_by)
values (pg_temp.fx('template'), pg_temp.fx('org'), 1, '{"items":[]}'::jsonb, pg_temp.fx('editor')),
       (pg_temp.fx('template'), pg_temp.fx('org'), 2, '{"items":[]}'::jsonb, pg_temp.fx('editor'));

-- ================================= A. the revision pointer only moves forward
set local role authenticated;
select pg_temp.act_as('editor');

select pg_temp.expect_error(format(
  'update public.plan_templates set current_revision = 1 where id = %L', pg_temp.fx('template')),
  '23514', 'A1 editor rolls the pointer back to a superseded revision');
select pg_temp.expect_error(format(
  'update public.plan_templates set current_revision = 99 where id = %L', pg_temp.fx('template')),
  '23514', 'A2 editor points past the last revision');
select pg_temp.expect_error(format(
  'update public.plan_templates set current_revision = 0 where id = %L', pg_temp.fx('template')),
  '23514', 'A3 editor empties the pointer');

do $$ begin
  if pg_temp.revision_of() <> 2 then
    raise exception 'A4 the pointer moved after refused writes: now %', pg_temp.revision_of();
  end if;
end $$;

-- ====================================== B. an archived template is read-only
set local role postgres;
update public.plan_templates set archived_at = now() where id = pg_temp.fx('template');

set local role authenticated;
select pg_temp.act_as('editor');
select pg_temp.expect_error(format(
  'update public.plan_templates set name = ''Renamed while archived'' where id = %L', pg_temp.fx('template')),
  '23514', 'B1 editor renames an archived template');
select pg_temp.expect_error(format(
  'update public.plan_templates set description = ''Edited while archived'' where id = %L', pg_temp.fx('template')),
  '23514', 'B2 editor edits an archived template description');
select pg_temp.expect_error(format(
  'update public.plan_templates set current_revision = 3 where id = %L', pg_temp.fx('template')),
  '23514', 'B3 editor advances an archived template');

-- ============================ C. the API's own paths still work through it
select public.set_plan_template_archived(pg_temp.fx('template'), false);
do $$ begin
  if (select archived_at from public.plan_templates where id = pg_temp.fx('template')) is not null then
    raise exception 'C1 set_plan_template_archived did not restore the template';
  end if;
end $$;

select public.save_plan_template(
  p_organization_id => pg_temp.fx('org'),
  p_template_id     => pg_temp.fx('template'),
  p_expected_revision => 2,
  p_name            => 'Ptw Order',
  p_content         => '{"items":[]}'::jsonb);
do $$ begin
  if pg_temp.revision_of() <> 3 then
    raise exception 'C2 save_plan_template did not bump the revision to 3 (now %)', pg_temp.revision_of();
  end if;
  if not exists (select 1 from public.plan_template_revisions
                  where template_id = pg_temp.fx('template') and revision = 3) then
    raise exception 'C3 save_plan_template wrote no revision 3 row';
  end if;
end $$;

select public.set_plan_template_archived(pg_temp.fx('template'), true);
do $$ begin
  if (select archived_at from public.plan_templates where id = pg_temp.fx('template')) is null then
    raise exception 'C4 set_plan_template_archived did not archive the template';
  end if;
end $$;
select public.set_plan_template_archived(pg_temp.fx('template'), false);

-- ===================== D. renaming a live template directly is still allowed
update public.plan_templates set name = 'Ptw Order renamed' where id = pg_temp.fx('template');
do $$ begin
  if (select name from public.plan_templates where id = pg_temp.fx('template')) <> 'Ptw Order renamed' then
    raise exception 'D1 a plan editor could not rename a live template';
  end if;
end $$;

set local role postgres;
rollback;
