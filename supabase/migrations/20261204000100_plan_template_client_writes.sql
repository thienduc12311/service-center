-- W11-SEC-D1 (= W11-TPL-D2): a `plans.edit` holder could raw-PATCH
-- `plan_templates` through PostgREST and bypass two rules the API enforces.
--
-- F10 (`20261027000000`) grants `update (name, description, current_revision,
-- archived_at, updated_by)` to `authenticated`, and `plan_templates_update`
-- only asks for edit access at the template's scope. The grants cannot simply
-- be revoked the way the calendar-feed ones were (W10-FGH-D7): the functions
-- that write templates — `save_plan_template`, `set_plan_template_archived` —
-- are not SECURITY DEFINER, so they write with the caller's own privileges.
--
-- A trigger closes the two holes instead, and states the invariants the
-- functions already keep, so it binds the direct path and the function path
-- alike:
--
--   * `current_revision` is a pointer the API owns. It only ever moves forward
--     one at a time (`save_plan_template` does `current_revision + 1` before
--     writing the new revision row). A client could set it to any integer:
--     back to an old revision, silently restoring superseded content, or past
--     the end so `getPlanTemplate` 404s.
--   * An archived template is read-only until it is restored
--     (`save_plan_template` refuses one; the direct path did not).
--
-- Renaming stays open: a plan editor may rename a template through the API,
-- so doing it directly is the same authority, not an escalation.

create or replace function private.plan_templates_guard_client_writes()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if new.current_revision is distinct from old.current_revision
     and new.current_revision is distinct from old.current_revision + 1 then
    raise exception 'A template revision moves forward one at a time'
      using errcode = '23514', hint = 'template_revision_invalid';
  end if;

  if old.archived_at is not null and new.archived_at is not null
     and (new.name is distinct from old.name
          or new.description is distinct from old.description
          or new.current_revision is distinct from old.current_revision) then
    raise exception 'Restore this template before editing it'
      using errcode = '23514', hint = 'template_archived';
  end if;

  return new;
end;
$$;

drop trigger if exists plan_templates_guard_client_writes on public.plan_templates;
create trigger plan_templates_guard_client_writes
  before update on public.plan_templates
  for each row execute function private.plan_templates_guard_client_writes();
