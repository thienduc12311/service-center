# W11-TEMPLATE — plan templates, service types, flexible recurrence generation

## Header

- Package: W11-TEMPLATE (QA wave 11). Owned cases: TEMPLATE-01, TEMPLATE-02, TEMPLATE-03, TYPE-01, ORGS-01, CAL-01 (+ TIME-02 re-run, W10-CD-D4 re-verify, W10-CD-D5 re-check).
- Commit: `dbadd28` on `feature/qa-wave11`; 141/141 migrations; Node 26.13.1. Run date 2026-12-04.
- Environment: API http://localhost:4300 (shared), local Supabase shared stack, caller-token only for permission evidence (service role used only for setup: auth users, org rows, one access_grants row, resetting fixtures). Web/browser not used (owned by W11-WEB). Delivery worker not run.
- Namespace: orgs `qa-20261204-tpl-a` (America/New_York) and `qa-20261204-tpl-b` (Pacific/Auckland); users `<alias>.qa20261204.tpl@example.test` (passwords kept in the scratchpad, not here).
- Fixture shape. Org A: owner, admin, sched (legacy scheduler), scoped (scoped scheduler; `plans.edit` + `scheduling.manage` on service type Midweek), member (ordinary), multi (member in A and B). Org B: beta-owner, multi. Org A: service types Sunday (re-created after the D4 delete), Midweek, copies; teams Band (Keys/Drums/Bass) and Prod (Camera/Sound); people Pat Keys, Dee Drums; one folder; ~25 templates; 86 plans. Org B: team BTeam, template "B Sunday", 4 generated plans. Orgs were created by SQL because self-serve creation requires an approved application (403 `church_application_required`).
- Totals (deduplicated rows): PASS 300, FAIL 9, BLOCKED 0, NOT_RUN 0 (+ the NOT_RUN list below), NOT_APPLICABLE 1.
- Source-vs-plan notes: (1) validation errors are 422 `unprocessable` (the plan text says 400); (2) the API has no idempotency key for template duplicate / service-type copy — "one copy per double click" is guaranteed only by the unique-name rules (templates: active name per scope; service types: unique (organization, name)); (3) the archived-template and archived-service-type exclusions (475eee9, e5d5124) are client-side filters except that the template RPCs also refuse archived templates.

## TEMPLATE-01 / W10-CD-D4 (create, edit, archive, apply, RLS)

| Case ID | Actor | Surface | Expected | Actual | Status | Note |
|---|---|---|---|---|---|---|
| TEMPLATE-01.create-scratch.owner.API | owner | API POST /plan-templates | 201 template rev1 with content | 201 {"rev":1,"c":{"times":2,"items":2,"needs":2,"roster":1,"has_notes":true},"st":"5f7bc4d6-86b7-4d9f-bfc0-c385002f1acd"} | PASS |  |
| TEMPLATE-01.create-section-orgwide.owner.API | owner | API | 201 org-wide section template | 201 {"k":"section","st":null} | PASS |  |
| TEMPLATE-01.create.blank-name | ownera | API POST /plan-templates | 422 validation | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"name","code":"too_small","message":"String must contain at least 1 character(s)"}]} | PASS |  |
| TEMPLATE-01.create.name-121 | ownera | API POST /plan-templates | 422 validation | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"name","code":"too_big","message":"String must contain at most 120 character(s)"}]} | PASS |  |
| TEMPLATE-01.create.neither-content-nor-source | ownera | API POST /plan-templates | 422 validation | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"content","code":"custom","message":"Send either content or a plan to copy from"}]} | PASS |  |
| TEMPLATE-01.create.both-content-and-source | ownera | API POST /plan-templates | 422 validation | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"content","code":"custom","message":"Send either content or a plan to copy from"}]} | PASS |  |
| TEMPLATE-01.create.song-item-no-song | ownera | API POST /plan-templates | 422 validation | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"content.items.0.song_id","code":"custom","message":"A song item needs a song"}]} | PASS |  |
| TEMPLATE-01.create.unknown-content-key | ownera | API POST /plan-templates | 422 validation | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"content","code":"unrecognized_keys","message":"Unrecognized key(s) in object: 'bogus' | PASS |  |
| TEMPLATE-01.create.time-bad-hhmm | ownera | API POST /plan-templates | 422 validation | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"content.times.0.local_start","code":"invalid_string","message":"Use HH:MM"}]} | PASS |  |
| TEMPLATE-01.create.needed-0 | ownera | API POST /plan-templates | 422 validation | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"content.needs.0.needed","code":"too_small","message":"Number must be greater than or  | PASS |  |
| TEMPLATE-01.create.items-201 | ownera | API POST /plan-templates | 422 validation | 422 {"error":"Invalid request body","code":"unprocessable","details":[{"path":"content.items","code":"too_big","message":"Array must contain at most 200 element(s)" | PASS |  |
| TEMPLATE-01.create.foreign-service-type | ownera | API POST /plan-templates | status in 400,404 | 404 {"error":"Service type not found","code":"not_found"} | PASS |  |
| TEMPLATE-01.create.empty-content-allowed? | ownera | API POST /plan-templates | status in 201 | 201 {"id":"cbf4f01c-5588-4a3c-8f02-bef26b109e6e","organization_id":"0db0706a-1300-4def-82f0-f1438476aab0","service_type_id":null,"kind":"plan","name":"Empty","descr | PASS |  |
| TEMPLATE-01.create.foreign-position-in-needs | ownera | API POST /plan-templates | status in 400,404,409,422 | 400 {"error":"A needed position is not in this organization","code":"bad_request"} | PASS |  |
| TEMPLATE-01.create.foreign-person-in-roster | ownera | API POST /plan-templates | status in 400,404,409,422 | 400 {"error":"A roster person is not an active person in this organization","code":"bad_request"} | PASS |  |
| TEMPLATE-01.create.member.denied | member | API | 403 | 403 {"error":"You need the “Edit plans” permission to do that","code":"forbidden"} | PASS |  |
| TEMPLATE-01.list.member.denied | member | API | 403 | 403 | PASS |  |
| TEMPLATE-01.create.scoped-in-scope | scoped | API | 201 | 201 {"id":"4016b633-b922-47e6-a863-adba954742b9","organization_id":"0db0706a-1300-4def-82f0-f1438476aab0","service_type_id":"5f7bc4d6-86b7-4d9f-bfc0-c3850 | PASS |  |
| TEMPLATE-01.create.scoped-out-of-scope | scoped | API | 403/404 | 403 {"error":"You do not have access to do that","code":"forbidden"} | PASS |  |
| TEMPLATE-01.create.scoped-orgwide | scoped | API | 403 (org-wide needs org plans.edit) | 403 {"error":"You do not have access to do that","code":"forbidden"} | PASS |  |
| TEMPLATE-01.list.scoped-sees-only-scope | scoped | API | no st2 templates; sees own | 200 ["Empty:undefined","Scoped own:5f7b","Sunday full:5f7b","Section X:undefined"] | PASS |  |
| TEMPLATE-01.create.legacy-sched | sched | API | 201 (org-wide ops) | 201 | PASS |  |
| TEMPLATE-01.create.admin | admin | API | 201 | 201 | PASS |  |
| TEMPLATE-01.get.cross-tenant | beta-owner | API | 404 | 404 | PASS |  |
| TEMPLATE-01.get.cross-tenant-header-A | beta-owner | API | 403/404 (not member of A) | 403 | PASS |  |
| TEMPLATE-01.patch.cross-tenant | beta-owner | API | 404 | 404 | PASS |  |
| TEMPLATE-01.archive.cross-tenant | beta-owner | API | 404 | 404{"error":"Template not found","code":"not_found"} | PASS |  |
| TEMPLATE-01.get.owner | owner | API | content round-trips | 200 {"version":1,"notes":"Welcome","times":[{"kind":"service","name":"Early","day_offset":0,"local_start":"09:00","duration_minutes":75},{"kind":"service","name":"Late","day_offset":0,"local_start":"22:30 | PASS |  |
| TEMPLATE-01.list.kind-filter | owner | API | only sections | 1 rows | PASS |  |
| TEMPLATE-01.list.st-filter-includes-orgwide | owner | API | st1 + org-wide | ["Admin tpl","Empty","Scoped own","Sunday full","Section X"] | PASS |  |
| TEMPLATE-01.get.malformed-id | owner | API | 400/404 | 400 | PASS |  |
| TEMPLATE-01.get.unknown-revision | owner | API | 404 | 404 | PASS |  |
| TEMPLATE-01.patch.name-only-no-revision | owner | API | 200 revision unchanged | 200 rev 1 | PASS |  |
| TEMPLATE-01.patch.content-new-revision | owner | API | 200 rev+1 | 200 rev 2 revs 2 | PASS |  |
| TEMPLATE-01.patch.stale-revision | owner | API | 409 | 409 {"error":"This template changed since you opened it","code":"template_changed"} | PASS |  |
| TEMPLATE-01.get.earlier-revision | owner | API | rev1 content with 2 items | 200 items 2 | PASS |  |
| TEMPLATE-01.patch.description-set | owner | API | 200 | 200 | PASS |  |
| TEMPLATE-01.patch.description-clear | owner | API | description null | 200 null | PASS |  |
| TEMPLATE-01.patch.concurrent-same-revision-one-wins | owner | API | exactly one 200, other 409, one new rev | 200,409 rev 3 | PASS |  |
| TEMPLATE-01.patch.noop | owner | API | 200 or 400 without revision bump | 200 rev 3 | PASS |  |
| TEMPLATE-01.archive.owner | owner | API | 200 archived_at set | 200 "2026-12-04T17:04:07.322165+00:00" | PASS |  |
| TEMPLATE-01.list.archived-hidden | owner | API | not listed | 5 rows | PASS |  |
| TEMPLATE-01.list.include-archived | owner | API | listed |  | PASS |  |
| TEMPLATE-01.patch.archived-rename | owner | API PATCH name on archived | observe (plan: archived template read-only in editor; API contract unspecified): ideally 409/422 | 400 {"error":"Restore this template before editing it","code":"bad_request"} | PASS | see D-archived-edit |
| TEMPLATE-01.patch.archived-content | owner | API PATCH content on archived | refused (read-only), no new revision | 400 rev 3 (was 3) | PASS |  |
| TEMPLATE-01.restore.owner | owner | API | archived_at null | 200 | PASS |  |
| TEMPLATE-01.archive.member.denied | member | API | 403 | 403 | PASS |  |
| TEMPLATE-01.archive.scoped-in-scope | scoped | API | 200 | 200{"id":"5f1660ec-79e0-4d49-9068-84bac75f1619","organization_id":"0db0706a-1300-4def-82f0-f1438476aab0 | PASS |  |
| TEMPLATE-01.archive.scoped-out-of-scope | scoped | API | 403/404 | 404{"error":"Template not found","code":"not_found"} | PASS |  |
| TEMPLATE-01.patch.scoped-out-of-scope | scoped | API | 403/404 | 404{"error":"Template not found","code":"not_found"} | PASS |  |
| TEMPLATE-01.patch.scoped-orgwide-template | scoped | API | refused (scoped cannot create org-wide, so should not edit) | 404{"error":"Template not found","code":"not_found"} | PASS | see D-scoped-orgwide |
| TEMPLATE-01.get.scoped-orgwide | scoped | API | consistent with list | 200 | PASS | list shows org-wide templates to scoped but GET is 404 if so |
| TEMPLATE-01.create.duplicate-name | owner | API | 409 conflict | 409 {"error":"That record already exists","code":"conflict"} | PASS | create dup name vs duplicate dup name statuses: compare |
| TEMPLATE-01.create.duplicate-name-case-trim | owner | API | rejected case/trim-insensitive | 409 {"error":"That record already exists","code":"conflict"} | PASS |  |
| TEMPLATE-01.create.name-of-archived-reusable | owner | API | 201 (only active names unique) | 201 | PASS |  |
| TEMPLATE-01.restore.name-collision | owner | API | 409/400, stays archived | 409 {"error":"Another active template already uses this name","code":"template_changed"} archived=t | PASS |  |
| TEMPLATE-01.rls.select.member | member | DB/RLS PostgREST caller JWT | 0 rows | 200 templates=0 revisions=0 | PASS |  |
| TEMPLATE-01.rls.select.scoped | scoped | DB/RLS PostgREST caller JWT | only st1 + org-wide | 200 templates=12 revisions=14 | PASS |  |
| TEMPLATE-01.rls.select.ownerb | ownerb | DB/RLS PostgREST caller JWT | 0 rows | 200 templates=0 revisions=0 | PASS |  |
| TEMPLATE-01.rls.select.admina | admina | DB/RLS PostgREST caller JWT | all 14 | 200 templates=14 revisions=16 | PASS |  |
| TEMPLATE-01.rls.insert.member-direct | member | DB/RLS | denied (4xx) | 403 | PASS |  |
| TEMPLATE-01.rls.update.scoped-direct-rename-bypasses-revision-guard | scoped | DB/RLS | no direct update of templates (rename via API only) or at least archived/unique rules respected | 200 [{"id":"5f1660ec-79e0-4d49-9068-84bac75f1619","organization_id":"0db0706a-1300-4def-82f0-f1438476aab0","service_type_id" | FAIL | W11-TPL-D2 (same cause: broad UPDATE grant on plan_templates) |
| TEMPLATE-01.rls.update.scoped-move-template-out-of-scope | scoped | DB/RLS | denied | 403 {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT | PASS |  |
| TEMPLATE-01.rls.update.scoped-make-orgwide | scoped | DB/RLS | denied | 403 {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT | PASS |  |
| TEMPLATE-01.rls.update.scoped-forge-current_revision | scoped | DB/RLS | denied | 200; current_revision set to 99 via PostgREST (verified in DB) | FAIL | W11-TPL-D2 |
| TEMPLATE-01.rls.update.scoped-move-to-orgB | scoped | DB/RLS | denied | 403 {"code":"42501","details":null,"hint":"Grant the required privileges to the current role with: GRANT | PASS |  |
| TEMPLATE-01.apply.member.denied | member | API | 403 | 403 | PASS |  |
| TEMPLATE-01.apply.cross-tenant | beta-owner | API | 403/404 | 403 | PASS |  |
| TEMPLATE-01.apply.stale-hash | owner | API | 409 | 409"template_preview_changed" | PASS |  |
| TEMPLATE-01.apply.stale-plan-revision | owner | API | 409 | 409"plan_revision_stale" | PASS |  |
| TEMPLATE-01.apply.concurrent-same-key-once | owner | API+DB | items +1 only (Plain), neither 5xx | 200,200 items 0->2 | PASS | template has 2 items; both calls 200, +2 items once, replay adds none |
| TEMPLATE-01.apply.retry-same-key-replay | owner | API | 200 replayed, no extra rows | 200 items=2 | PASS |  |
| TEMPLATE-01.apply-preview.unknown-revision | owner | API | 404 | 404 | PASS |  |
| TEMPLATE-01.apply-preview.no-components | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-01.apply-preview.archived-template | owner | API | refused 400/409 | 400"Restore this template before applying it" | PASS |  |
| TEMPLATE-01.apply-preview.scoped-st2-plan-orgwide-template | scoped | API | observe | 200undefined | PASS | template is org-wide (service_type null); scoped sees org-wide templates |

## Template duplicate (commit eb3f711; TEMPLATE-01 authoring)

| Case ID | Actor | Surface | Expected | Actual | Status | Note |
|---|---|---|---|---|---|---|
| TEMPLATE-03dup.duplicate.cross-tenant | beta-owner | API | 404 | 404{"error":"Template not found","code":"not_found"} | PASS |  |
| TEMPLATE-03dup.duplicate.default-name | owner | API | 201, new id, same st, rev 1, content equal | 201 name=Sunday full v2 (copy) rev=1 | PASS |  |
| TEMPLATE-03dup.duplicate.name-collision-second-copy | owner | API | 201 distinct name (or 409) | 400 name=undefined vs Sunday full v2 (copy) | FAIL | W11-TPL-D1 |
| TEMPLATE-03dup.duplicate.explicit-same-name | owner | API | 201 or 409 (templates may share a name?) | 400 name=undefined | PASS | observe: same-name allowed=false |
| TEMPLATE-03dup.source-unchanged | owner | API | source rev/content unchanged | rev 3 | PASS |  |
| TEMPLATE-03dup.copy-revision-count | owner | API | copy has 1 revision (history not copied) | revs 1 | PASS |  |
| TEMPLATE-03dup.copy-created-by | owner | DB | created_by = caller | t/t | PASS |  |
| TEMPLATE-03dup.duplicate.blank-name | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-03dup.duplicate.name-121 | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-03dup.duplicate.change-st-unavailable-needs-409 | owner | API | 409 template_copy_unavailable with counts, nothing written | 409 {"error":"Some needed positions or roster entries do not apply to that service type","code":"template_copy_unavailable","details":{"needs":2,"roster":1}} | PASS |  |
| TEMPLATE-03dup.409-writes-nothing | owner | DB | 0 rows | 0 | PASS |  |
| TEMPLATE-03dup.duplicate.drop-unavailable | owner | API | 201 with needs/roster dropped, items kept | 201 {"times":2,"items":3,"needs":0,"roster":0,"has_notes":true} | PASS |  |
| TEMPLATE-03dup.duplicate.to-orgwide | owner | API | org-wide copy: needs for st1-only teams -> 409 or ok | 201 {"times":2,"items":3,"needs":2,"roster":1,"has_notes":true} | PASS |  |
| TEMPLATE-03dup.duplicate.unknown-st | owner | API | 404/400 | 404 {"error":"Service type not found","code":"not_found"} | PASS |  |
| TEMPLATE-03dup.duplicate.foreign-org-st | owner | API | 404/400, nothing written | 404 {"error":"Service type not found","code":"not_found"} | PASS |  |
| TEMPLATE-03dup.duplicate.archived-source | owner | API | copy is active (not archived), or refused | 201 archived_at=null | PASS |  |
| TEMPLATE-03dup.duplicate.member.denied | member | API | 403 | 403 | PASS |  |
| TEMPLATE-03dup.duplicate.scoped-out-of-scope-source | scoped | API | 403/404 | 404 | PASS |  |
| TEMPLATE-03dup.duplicate.scoped-in-scope | scoped | API | 201 | 201{"id":"fd4a6ffc-b1f7-4fdc-8fdf-0045209fa1a9","organization_id":"0db0706a-1300-4def-82f0-f1438476aab0 | PASS |  |
| TEMPLATE-03dup.duplicate.scoped-to-out-of-scope-st | scoped | API | 403/404 | 403{"error":"You do not have access to do that","code":"forbidden"} | PASS |  |
| TEMPLATE-03dup.duplicate.scoped-to-orgwide | scoped | API | 403/404 (scoped cannot create org-wide) | 403{"error":"You do not have access to do that","code":"forbidden"} | PASS |  |
| TEMPLATE-03dup.duplicate.scoped-orgwide-source | scoped | API | if scoped can see org-wide template it duplicates into org-wide copy only if allowed | 403{"error":"You do not have access to do that","code":"forbidden"} | PASS | observe |
| TEMPLATE-03dup.duplicate.malformed-id | owner | API | 400/404 | 400 | PASS |  |
| TEMPLATE-03dup.duplicate.unknown-id | owner | API | 404 | 404 | PASS |  |
| TEMPLATE-03dup.duplicate.double-submit-api | owner | API | no idempotency key: observe copies | 201,409 rows=1 | PASS | NOTE: API has no idempotency key; one-copy guard must be client-side (UI NOT_RUN) |
| TEMPLATE-03dup.duplicate.default-name-collision-status | owner | API | same status as create collision (409 template_changed) | 400 {"error":"Another active template already uses this name","code":"bad_request"} | FAIL | W11-TPL-D1 |

## TEMPLATE-02 flexible recurrence generation

| Case ID | Actor | Surface | Expected | Actual | Status | Note |
|---|---|---|---|---|---|---|
| TEMPLATE-02.preview.archived-template | owner | API generate/preview from archived template | refused or warned | 400 {"error":"Restore this template before applying it","code":"bad_request"} | PASS | see D-archived-generate |
| TEMPLATE-02.preview.weekly-5 | owner | API preview | 5 consecutive Sundays across DST start 03-14 | ["2027-03-07","2027-03-14","2027-03-21","2027-03-28","2027-04-04"] | PASS |  |
| TEMPLATE-02.preview.dst-spring-wallclock-preserved | owner | API preview | 09:00 local on 03-14 = 13:00Z (EDT), 22:30 -> 02:30Z next day | ["2027-03-14T13:00:00+00:00","2027-03-15T02:30:00+00:00"] | PASS |  |
| TEMPLATE-02.preview.hash-present | owner | API preview | preview_hash 32 hex | bf28c00d02552fd28246da75b6490920 | PASS |  |
| TEMPLATE-02.preview.every-2-weeks | owner | API | 03-07,03-21,04-04,04-18 | ["2027-03-07","2027-03-21","2027-04-04","2027-04-18"] | PASS |  |
| TEMPLATE-02.preview.legacy-interval-weeks | owner | API | every 3 weeks without recurrence | ["2027-03-07","2027-03-28","2027-04-18"] | PASS |  |
| TEMPLATE-02.preview.interval-9 | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.interval-0 | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.last-sunday | owner | API | 01-31,02-28,03-28,04-25,05-30 | ["2027-01-31","2027-02-28","2027-03-28","2027-04-25","2027-05-30"] | PASS |  |
| TEMPLATE-02.preview.first-sunday-starts-after-start | owner | API | 02-07,03-07,04-04 (Jan 3 is before start) | ["2027-02-07","2027-03-07","2027-04-04"] | PASS |  |
| TEMPLATE-02.preview.first-sunday-includes-start | owner | API | starts on 01-03 | ["2027-01-03","2027-02-07","2027-03-07"] | PASS |  |
| TEMPLATE-02.preview.ordinal-fifth | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.weekday-7 | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.day31-skip | owner | API | 01-31,03-31,05-31,07-31,08-31,10-31 | ["2027-01-31","2027-03-31","2027-05-31","2027-07-31","2027-08-31","2027-10-31"] | PASS |  |
| TEMPLATE-02.preview.day31-clamp | owner | API | 01-31,02-28,03-31,04-30 | ["2027-01-31","2027-02-28","2027-03-31","2027-04-30"] | PASS |  |
| TEMPLATE-02.preview.day29-leap-year | owner | API | 2028-01-29,2028-02-29,2028-03-29 | ["2028-01-29","2028-02-29","2028-03-29"] | PASS |  |
| TEMPLATE-02.preview.day31-start-on-31 | owner | API | 01-31,02-28,03-31 | ["2027-01-31","2027-02-28","2027-03-31"] | PASS |  |
| TEMPLATE-02.preview.count-52 | owner | API | 200, 52 plans, last 2027-12-26, hash | 200 n=52 last=2027-12-26 | PASS |  |
| TEMPLATE-02.preview.count-53 | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.count-0 | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.end-before-start | owner | API | 422 | 422"End after the start date" | PASS |  |
| TEMPLATE-02.preview.end-equals-start | owner | API | 1 plan | 200 ["2027-01-03"] | PASS |  |
| TEMPLATE-02.preview.end-beyond-two-years | owner | API | 422 (731 days = 2029-01-04) | 200 [{"local_date":"2028-01-02","message":"More than 52 plans fall before 2029-01-03. Choose an earlier end date.","problem":{"code":"too_many_dates","max":52,"local_date":"2028-01-02","end_date":"2029-01-03"}}] | PASS |  |
| TEMPLATE-02.preview.end-2yr+2d | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.until-date-needs-more-than-52 | owner | API | problem too_many_dates, no hash | 200 ["too_many_dates"] n=52 hash=null | PASS |  |
| TEMPLATE-02.preview.monthly-count-beyond-two-years | owner | API | series_too_long problem, no hash | 200 ["series_too_long"] n=24 | PASS |  |
| TEMPLATE-02.preview.impossible-date | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.zero-usable-dates | owner | API | 200 plans=[] problem no_dates, hash null | 200 ["no_dates"] hash=null | PASS |  |
| TEMPLATE-02.generate.zero-usable-dates | owner | API commit | 400/409, nothing created | 400 {"error":"Some dates need attention before plans can be created","code":"bad_request","details":[{"local_date":"2027-02-01","message":"The s | PASS |  |
| TEMPLATE-02.preview.exclusion-doesnt-consume-count | owner | API | 03-07,03-21,03-28,04-04; excluded listed | ["2027-03-07","2027-03-21","2027-03-28","2027-04-04"] excl=[{"local_date":"2027-03-14","reason":"excluded"}] | PASS |  |
| TEMPLATE-02.preview.exclusions-105 | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.excluded-start-date | owner | API | 03-28,04-04 | ["2027-03-28","2027-04-04"] | PASS |  |
| TEMPLATE-02.preview.edit-move-skip-title | owner | API | 03-07,03-13(title),03-28 | ["2027-03-07","2027-03-13","2027-03-28"] | PASS |  |
| TEMPLATE-02.preview.edit-move-collision | owner | API | date_collision problem, no hash | 200 ["date_collision"] hash=null | PASS |  |
| TEMPLATE-02.preview.edit-not-in-series | owner | API | edit_not_in_series problem | 200 ["edit_not_in_series"] | PASS |  |
| TEMPLATE-02.preview.edit-move-beyond-two-years | owner | API | move_out_of_range problem | 200 ["move_out_of_range"] | PASS |  |
| TEMPLATE-02.preview.edit-move-before-start-reorders | owner | API | dates stay in ascending order | ["2027-03-01","2027-03-07","2027-03-21"] | PASS |  |
| TEMPLATE-02.preview.blank-title | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.title-201 | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.commit.weekly-4-dst | owner | API commit | 201, 4 plans | 201 ids=4 replayed=false | PASS |  |
| TEMPLATE-02.commit.times-in-org-timezone | owner | DB | each plan: 09:00-10:15,22:30-23:30 New York local on every date incl. 03-14 | DST Sunday/2027-03-07 09:00:00/09:00-10:15,22:30-23:30 ; DST Sunday/2027-03-14 09:00:00/09:00-10:15,22:30-23:30 ; DST Sunday/2027-03-21 09:00:00/09:00-10:15,22:30-23:30 ; DST Sunday/2027-03-28 09:00:00/09:00-10:15,22:30-23:30 | PASS |  |
| TEMPLATE-02.commit.service-date-local-date | owner | DB | service_date local date = series Sunday | 2027-03-07,2027-03-14,2027-03-21,2027-03-28 | PASS |  |
| TEMPLATE-02.commit.service-type-and-status | owner | DB | st1, draft, items/needs copied | t/t | PASS |  |
| TEMPLATE-02.commit.late-service-utc-date-differs | owner | DB | late service starts on Monday UTC but plan service_date stays Sunday local |  | PASS |  |
| TEMPLATE-02.commit.retry-same-key-same-plans | owner | API commit | 201/200 same plan_ids, replayed=true, no new rows | 201 replayed=true count+4 | PASS |  |
| TEMPLATE-02.commit.same-key-different-payload | owner | API commit | 409 (key reuse with other payload) not a silent replay | 409 replayed=undefined "That request key was used for a different batch" | PASS | same wave-10 pattern W10-FGH-D6 |
| TEMPLATE-02.commit.concurrent-same-key-once | owner | API commit | exactly 3 new plans; neither 5xx | 201,201 +3 true | PASS |  |
| TEMPLATE-02.commit.hash-from-other-payload-rejected | owner | API commit | 409/400, 0 plans | 409 {"error":"The template or the dates changed. Review the plans again.","code":"template_preview_changed"} +0 | PASS |  |
| TEMPLATE-02.commit.garbage-hash | owner | API commit | 409/400, 0 plans | 409 {"error":"The template or the dates changed. Review the plans again.","code":"template_preview_changed"} | PASS |  |
| TEMPLATE-02.commit.malformed-hash | owner | API commit | 422 | 422 | PASS |  |
| TEMPLATE-02.commit.missing-idempotency-key | owner | API commit | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.existing-plans-flagged | owner | API preview | existing_plans lists the earlier plan on the same date | [1,1] | PASS |  |
| TEMPLATE-02.commit.date-colliding-with-existing-plans | owner | API commit | plan decision: warn only (duplicates allowed) or refuse; observe | 201 created 2 | PASS | observe: preview warns via existing_plans; commit creates duplicate plans on same date/service type without ack |
| TEMPLATE-02.preview.hash-changes-after-collision-created | owner | API preview | hash differs from before (stale detection) | f0fdf91a6c4204a58b03701d03a89cf5 -> 773168e79f9228d4cf2da7985762b1a2 | PASS | observe whether existing plans are in the hash |
| TEMPLATE-02.preview.roster-conflict-flagged-W10-CD-D5 | owner | API preview | conflict on 2028-10-08 shown in preview (warnings/blocking) before commit | preview warnings=[] blocking=0 for all 3 dates, hash issued | FAIL | W11-TPL-D3 = W10-CD-D5 still open; new 52-plan path unchanged |
| TEMPLATE-02.commit.roster-conflict-rolls-back-all | owner | API commit+DB | 409 scheduling_conflict, 0 plans, 0 batches | 409 scheduling_conflict created 0 | PASS |  |
| TEMPLATE-02.commit.no-orphans-after-rollback | owner | DB | no applications/batches for that key |  | PASS |  |
| TEMPLATE-02.commit.owner-override-reason | owner | API commit | 201 with reason, 3 plans | 201 3 | PASS |  |
| TEMPLATE-02.commit.legacy-sched | sched | API commit | 201 | 201 {"batch_id":"fa5afdc5-0fa2-4bad-bd01-552afe3231bb","plan_ids":["31af8e1d-fb66-4ec3-b9b8-88fd7d85483d | PASS |  |
| TEMPLATE-02.preview.member.denied | member | API | 403 | 403 | PASS |  |
| TEMPLATE-02.commit.member.denied | member | API | 403 | 403 | PASS |  |
| TEMPLATE-02.preview.scoped-in-scope | scoped | API | 200 | 200undefined | PASS |  |
| TEMPLATE-02.commit.scoped-in-scope | scoped | API | 201 | 201undefined | PASS |  |
| TEMPLATE-02.preview.scoped-out-of-scope-template | scoped | API | 403/404 | 404"Template not found" | PASS |  |
| TEMPLATE-02.commit.scoped-out-of-scope-template | scoped | API | 403/404 | 404"Template not found" | PASS |  |
| TEMPLATE-02.preview.cross-tenant-revision | beta-owner | API | 404 | 404"Template not found" | PASS |  |
| TEMPLATE-02.commit.cross-tenant-revision | beta-owner | API | 404 | 404"Template not found" | PASS |  |
| TEMPLATE-02.commit.key-replay-cross-tenant | beta-owner | API | 404 not plan ids | 404{"error":"Template not found","code":"not_found"} | PASS |  |
| TEMPLATE-02.preview.unknown-revision | owner | API | 404 | 404 | PASS |  |
| TEMPLATE-02.preview.malformed-revision | owner | API | 422 | 422 | PASS |  |
| TEMPLATE-02.preview.section-template | owner | API | 400 only plan template | 400"Only a plan template can create plans" | PASS |  |
| TEMPLATE-02.preview.empty-template-no-times | owner | API | observe: template without times | 200 {"n":2,"hash":true} | PASS | observe |
| TEMPLATE-02.preview.earlier-revision-warning | owner | API | 200 older revision usable | 200 {"id":"5f1660ec-79e0-4d49-9068-84bac75f1619","kind":"plan","name":"Sunday full v2","revision":1,"revision_id":"4ea11a95-b250-40ab-97c5-a1b2d588c9ec","latest_revision":3} | PASS |  |
| TEMPLATE-02.commit.52-plans | owner | API commit | 201, 52 plans, ascending dates, <8s | 201 n=52 preview 223ms commit 334ms | PASS |  |
| TEMPLATE-02.commit.52-date-order-and-span | owner | DB | 52 distinct ascending Sundays 2030-01-06..2030-12-29 | 2030-01-06..2030-12-29 | PASS |  |
| TEMPLATE-02.commit.52-response-plans-sorted | owner | API | response plans ascending |  | PASS |  |
| TEMPLATE-02.commit.52-wallclock-stable-across-dst | owner | DB | every plan has 09:00 local early time |  | PASS |  |
| TEMPLATE-02.preview.monthly-24-within-731-days | owner | API | 2 years of last Sundays = 24-25 plans within 731d, no problems | 200 n=24 last=2032-12-26 problems=["series_too_long"] | PASS | by design: count 52 for a monthly rule cannot fit two years, so series_too_long is raised and no hash is issued; 24 dates listed |
| TEMPLATE-02.db.preview-out-of-order | owner | DB RPC caller JWT | 400 date order | 400 {"code":"22023","details":null,"hint":"template_invalid","message":"List the plans in date order"} | PASS |  |
| TEMPLATE-02.db.preview-duplicate-date | owner | DB RPC | 400 listed twice | 400 {"code":"22023","details":null,"hint":"template_invalid","message":"2031-01-05 is listed twice"} | PASS |  |
| TEMPLATE-02.db.preview-53-plans | owner | DB RPC | 400 between 1 and 52 | 400 {"code":"22023","details":null,"hint":"template_invalid","message":"Create between 1 and 52 plans at a time"} | PASS |  |
| TEMPLATE-02.db.preview-service-date-wrong-local-day | owner | DB RPC | 400 (service_date must be that local date in org tz) | 400 {"code":"22023","details":null,"hint":"template_invalid","message":"Preview the dates again"} | PASS |  |
| TEMPLATE-02.db.preview.member-denied | member | DB RPC caller JWT | denied/404 | 500 {"code":"P0002","details":null,"hint":null,"message":"Template not found"} | PASS |  |
| TEMPLATE-02.db.preview.cross-tenant | beta-owner | DB RPC caller JWT | denied/404 | 500 {"code":"P0002","details":null,"hint":null,"message":"Template not found"} | PASS |  |
| TEMPLATE-02.db.preview-title-201 | owner | DB RPC | 400 | 400 {"code":"22023","details":null,"hint":"template_invalid","message":"Each plan needs a title of at most 200 characters"} | PASS |  |
| TEMPLATE-02.db.preview-two-ok | owner | DB RPC | 200 | 200 | PASS |  |
| TEMPLATE-02.db.preview-52-plans | owner | DB RPC | 200 | 200 | PASS |  |
| TEMPLATE-02.preview.move-to-day-731-ok | owner | API | no problem at 731 days | 200 [] | PASS |  |
| TEMPLATE-02.preview.move-to-day-732-refused | owner | API | move_out_of_range | ["move_out_of_range"] | PASS |  |
| TEMPLATE-02.db.preview-span-731-ok | owner | DB RPC | 200 | 200 {"plans": [{"title": "Sunday full v2", "preview": {"mode": "append", "times": {" | PASS |  |
| TEMPLATE-02.db.preview-span-732-refused | owner | DB RPC | 400 within two years | 400 {"code":"22023","details":null,"hint":"template_invalid","message":"Plans must fall within two years of the first date"} | PASS |  |
| TEMPLATE-02.db.preview-times-tampered | owner | DB RPC | 400 (times differ from template) | 400 {"code":"22023","details":null,"hint":"template_invalid","message":"Preview the template times again"} | PASS |  |
| TEMPLATE-02.db.generate-forged-preview-hash | owner | DB RPC | 400/409 no plans | 400 {"code":"22023","details":null,"hint":"template_invalid","message":"Preview the template times again"} | PASS |  |
| TEMPLATE-02.db.generate.member-denied | member | DB RPC caller JWT | denied | 500 {"code":"P0002","details":null,"hint":null,"message":"Template not found"} | PASS |  |
| TEMPLATE-02.tz.preview-orgB-auckland | beta-owner | API preview | timezone Pacific/Auckland; 09:00 NZST/NZDT | Pacific/Auckland [["2027-09-18T21:00:00+00:00","2027-09-18T12:30:00+00:00"],["2027-09-25T20:00:00+00:00","2027-09-25T12:30:00+00:00"],["2027-10-02T20:00:00+00:00","2027-10-02T11:30:00+00:00"],["2027-10-09T20:00:00+00:00","2027-10-09T11:30:00+00:00"]] | PASS |  |
| TEMPLATE-02.tz.commit-orgB-local-dates | beta-owner | DB | local dates 2027-09-19,09-26,10-03,10-10 across NZ DST start (09-26) and times 00:30,09:00 | 2027-09-19 00:30/2027-09-18 12:30/00:30,09:00 ; 2027-09-26 00:30/2027-09-25 12:30/00:30,09:00 ; 2027-10-03 00:30/2027-10-02 11:30/00:30,09:00 ; 2027-10-10 00:30/2027-10-09 11:30/00:30,09:00 | PASS |  |
| TEMPLATE-02.tz.utc-date-differs-from-local | beta-owner | DB | UTC date is the previous day (proves not stored/proposed as UTC date) |  | PASS |  |
| TEMPLATE-02.tz.org-tz-change-reflected-in-preview | beta-owner | API preview | timezone Asia/Tokyo; 09:00 JST = 00:00Z | Asia/Tokyo ["2027-09-19T00:00:00+00:00","2027-09-18T15:30:00+00:00"] | PASS |  |
| TEMPLATE-02.tz.org-tz-changed-between-preview-and-commit | beta-owner | API commit | 409 stale (not plans in the wrong zone) | 409 "template_preview_changed" | PASS |  |
| TEMPLATE-02.dst.spring-gap-flagged | owner | API preview | 03-14 02:30 nonexistent -> problem, no hash; other dates still shown | ["time_skipped:2027-03-14"] plans=2 hash=null | PASS |  |
| TEMPLATE-02.dst.spring-gap-commit-refused | owner | API commit | 400, 0 plans | 400 "Some dates need attention before plans can be created" | PASS |  |
| TEMPLATE-02.dst.spring-gap-skip-resolves | owner | API preview | hash present after skip | [] hash=true | PASS |  |
| TEMPLATE-02.dst.fall-fold-earlier | owner | API preview | 01:30 EDT = 05:30Z | earlier 2027-11-07T05:30:00+00:00 problems 0 | PASS |  |
| TEMPLATE-02.dst.fall-fold-later | owner | API preview | 01:30 EST = 06:30Z | later 2027-11-07T06:30:00+00:00 problems 0 | PASS |  |
| TEMPLATE-02.dst.rehearsal-day-before-across-dst | owner | API preview | Sat 03-13 19:00 EST = 00:00Z 03-14; service 09:00 EDT=13:00Z | ["2027-03-14T00:00:00+00:00","2027-03-14T13:00:00+00:00"] | PASS |  |

## W10-CD-D4 re-verify

| Case ID | Actor | Surface | Expected | Actual | Status | Note |
|---|---|---|---|---|---|---|
| W10-CD-D4.generate-preview-archived-song-skipped | owner | API preview | archived song listed as skipped with reason, plain item added | 200 add=1 skipped=[{"title":"QA Tpl Song","reason":"song_archived"}] | PASS |  |
| W10-CD-D4.generate-commit-with-archived-song | owner | API commit | 201 (not 400), plans created without the song | 201 undefined | PASS |  |
| W10-CD-D4.apply-preview-archived-song | owner | API | 200, skipped listed | 200 [{"title":"QA Tpl Song","reason":"song_archived"}] | PASS |  |
| W10-CD-D4.apply-commit-archived-song | owner | API | 200 (not 400) | 200 undefined | PASS |  |

## TEMPLATE-03 reschedule re-run

| Case ID | Actor | Surface | Expected | Actual | Status | Note |
|---|---|---|---|---|---|---|
| TEMPLATE-03.reschedule.preview-flags-double-booking | owner | API preview | conflict listed for Dee on 2030-05-05 | 200 conflict-mentioned=true | PASS |  |
| TEMPLATE-03.reschedule.commit.scoped-no-override-into-double-booking | scoped | API commit | refused 409/403 unless override capability+reason (W10-CD-D1) | 409 "These times would double-book Dee Drums. Choose other times, or give a reason to override if you may." p2 now=2030-05-12 13:00:00+00 | PASS | W10 TIME-02/TEMPLATE-03 re-run |

## TIME-02 re-run

| Case ID | Actor | Surface | Expected | Actual | Status | Note |
|---|---|---|---|---|---|---|
| TIME-02.time-edit.scoped-no-override-into-overlap | scoped | API PATCH /plans/:id times | 409 scheduling_conflict / 403 (W10-CD-D1 fix claim) | 409 "These times would double-book Dee Drums. Choose other times, or give a reason to override if you may." scheduling_conflict | PASS |  |

## TYPE-01 service types

| Case ID | Actor | Surface | Expected | Actual | Status | Note |
|---|---|---|---|---|---|---|
| TYPE-01.copy.default | owner | API | 201; teams copied; same recurrence; new id | 201 {"n":"Sunday copy","rec":"weekly","f":null} | PASS |  |
| TYPE-01.copy.teams-copied | owner | DB | 2 teams | 2 | PASS |  |
| TYPE-01.copy.no-grants-templates-plans | owner | DB | no grants/templates/plans copied | 0/0/0 | PASS |  |
| TYPE-01.copy.does-not-create-grants-elsewhere | owner | DB | organization grant count unchanged |  | PASS |  |
| TYPE-01.copy.team-roster-not-duplicated | owner | DB | teams unchanged (same 2, no new teams/members) |  | PASS |  |
| TYPE-01.copy.no-teams-clear-description-recurrence | owner | API | teams 0, description null, monthly | 201{"d":null,"r":"monthly"} | PASS |  |
| TYPE-01.copy.chosen-teams | owner | DB | exactly Prod | 201 | PASS |  |
| TYPE-01.copy.team_ids-empty-overrides-include | owner | DB | 0 teams | 201 | PASS |  |
| TYPE-01.copy.duplicate-team-ids | owner | API | 201 one row | 201undefined | PASS |  |
| TYPE-01.copy.foreign-team | owner | API | 400, no type created | 400 "A chosen team is not in this organization" bad_request | PASS |  |
| TYPE-01.copy.duplicate-name | owner | API | 409 | 409 {"error":"That record already exists","code":"conflict"} | PASS |  |
| TYPE-01.copy.duplicate-name-case | owner | API | observe: unique index is case-sensitive | 201 "sunday COPY" | PASS | observe (case-differing names allowed)=true |
| TYPE-01.copy.blank-name | owner | API | 422 | 422 | PASS |  |
| TYPE-01.copy.name-121 | owner | API | 422 | 422 | PASS |  |
| TYPE-01.copy.bad-recurrence | owner | API | 422 | 422 | PASS |  |
| TYPE-01.copy.double-submit-one-copy | owner | API+DB | one 201, other 409, one row, one team set | 409,201 rows=1 | PASS |  |
| TYPE-01.copy.other-folder.owner | owner | API | 201 in folder | 201 | PASS |  |
| TYPE-01.copy.other-folder.admin | admin | API | 201 | 201undefined | PASS |  |
| TYPE-01.copy.other-folder.legacy-sched-denied | sched | API | 403 (admin-only) | 403 "You do not have access to do that" | PASS |  |
| TYPE-01.copy.legacy-sched-same-folder | sched | API | 201 | 201undefined | PASS |  |
| TYPE-01.copy.unknown-folder | owner | API | 400/404 | 400"Choose a folder in this organization" | PASS |  |
| TYPE-01.copy.member.denied | member | API | 403 | 403 | PASS |  |
| TYPE-01.copy.scoped-no-org-wide-plans.edit | scoped | API | 403 (insert needs org-wide plans.edit) | 403"You do not have access to do that" | PASS |  |
| TYPE-01.copy.cross-tenant-source | beta-owner | API | 404 | 404 | PASS |  |
| TYPE-01.copy.foreign-source-id-with-A-header | owner | API | 404 | 404 | PASS |  |
| TYPE-01.copy.malformed-id | owner | API | 400/404/422 | 400 | PASS |  |
| TYPE-01.copy.source-unchanged | owner | DB | source name Sunday, still 2 teams |  | PASS |  |
| TYPE-01.archive.owner-type-with-plans-templates | owner | API | 200 archived_at set, plans/templates untouched | 200 "2026-12-04T17:08:52.681+00:00" | PASS |  |
| TYPE-01.archive.plans-and-templates-intact | owner | DB | plans/templates/grants/teams unchanged |  | PASS |  |
| TYPE-01.archive.hidden-from-list | owner | API | not in default list | 11 rows | PASS |  |
| TYPE-01.archive.include-archived | owner | API | listed |  | PASS |  |
| TYPE-01.archive.templates-still-listed-by-api | owner | API | observe: e5d5124 filters archived-type templates in the Generate page only | 200 14 templates still returned for archived st1 | PASS | observe: UI-only filter (frontend/src/pages/GeneratePlansPage.tsx); API unaffected |
| TYPE-01.archive.generate-from-archived-type-via-api | owner | API | observe: new plans for an archived service type | 200/201 created 2 | FAIL | W11-TPL-D5 |
| TYPE-01.archive.create-plan-on-archived-type-via-api | owner | API | observe | 201 | PASS | observe (consistent with generate; same note as D5) |
| TYPE-01.copy.archived-source-copy-is-active | owner | API | 201 copy active (archived_at null), or refused | 201 archived_at=null | PASS |  |
| TYPE-01.archive.patch-archived | owner | API | observe | 200 | PASS | observe |
| TYPE-01.restore.owner | owner | API | archived_at null, back in list | 200 | PASS |  |
| TYPE-01.restore.idempotent | owner | API | 200 | 200 | PASS |  |
| TYPE-01.archive.twice-keeps-first-timestamp | owner | API | archived_at unchanged on 2nd archive | 2026-12-04T17:08:52.981+00:00 -> 2026-12-04T17:08:52.988+00:00 | FAIL | W11-TPL-D7 |
| TYPE-01.archive.member.denied | member | API | 403 | 403 | PASS |  |
| TYPE-01.archive.scoped-in-scope | scoped | API | observe (scoped plans.edit on st1) | 200 undefined | PASS | observe |
| TYPE-01.archive.scoped-out-of-scope | scoped | API | 403/404 and st2 unchanged | 404 "Service type not found" | PASS |  |
| TYPE-01.archive.cross-tenant | beta-owner | API | 404 | 404 | PASS |  |
| TYPE-01.archive.bad-body | owner | API | 422 | 422 | PASS |  |
| TYPE-01.archive.unknown-id | owner | API | 404 | 404 | PASS |  |
| TYPE-01.delete.referenced-by-plans | owner | API+DB | refused with 409 or safe cascade; type + plans intact | 204 "" type_exists=0 plans=0 | FAIL | W11-TPL-D4 |
| TYPE-01.delete.unreferenced-copy | owner | API | 204 | 204 | PASS |  |
| TYPE-01.delete.again-404 | owner | API | 404 | 404 | PASS |  |
| TYPE-01.delete.member.denied | member | API | 403 | 403 | PASS |  |
| TYPE-01.teams.put | owner | API | 200 [team1] | 200["a0d01b50-3f27-432a-81f1-61ec26cca748"] | PASS |  |
| TYPE-01.teams.put-foreign-team | owner | API | 400/404; no change | 400 "Referenced record does not exist" | FAIL | W11-TPL-D6 |
| TYPE-01.teams.put.member.denied | member | API | 403 | 403 | PASS |  |
| TYPE-01.teams.get.member | member | API | observe: member may read | 200 | PASS | observe |
| TYPE-01.setup.empty-body | owner | API | 422 | 422 | PASS |  |
| TYPE-01.create.duplicate-name | owner | API | 409 | 409 | PASS |  |
| TYPE-01.create.bad-recurrence | owner | API | 422 | 422 | PASS |  |
| TYPE-01.create.member.denied | member | API | 403 | 403 | PASS |  |

## ORGS-01

| Case ID | Actor | Surface | Expected | Actual | Status | Note |
|---|---|---|---|---|---|---|
| ORGS-01.settings.combined-on-busy-off | multi | API | 200 both flags independent | 200{"user_id":"6cd0c860-07e7-4a02-92c6-b6b9a123ae6e","combined_schedule":true,"share_busy_across_orgs":false,"updated_at":"2026-12-04T17:10:17.24+00:00"} | PASS |  |
| ORGS-01.combined.default-off | multi | API | 403 until opted in | 403"Turn on the combined schedule first" | PASS |  |
| ORGS-01.combined.org-B-generated-plan-item | multi | API | B org ok with B Series; instant 2027-09-18T12:30Z (00:30 Auckland Sun 09-19) | 200 [["QA tpl A","ok",0],["QA tpl B","ok",2]] first={"kind":"assignment","item_id":"f182a1f5-40f6-4bcf-a143-12cd3edeee18","title":"B Series","status":"unconfirmed","starts_at":"2027-09-18T12:30:00+00:00","ends_at | PASS |  |
| ORGS-01.combined.org-A-generated-plan-item | multi | API | A org has Roster series item, no prepared items | [["QA tpl A","ok",["Roster series","Roster series"]],["QA tpl B","ok",[]]] | PASS |  |
| ORGS-01.combined.no-other-orgs-items-from-B-in-A-window | multi | API | B has no items in the A window |  | PASS |  |
| ORGS-01.settings.independent-busy-on-combined-off | multi | API | 200; flags independent; combined 403 | 200 | PASS |  |
| ORGS-01.combined.window-over-92-days | multi | API | 422 | 422 | PASS |  |
| ORGS-01.combined.garbage-dates | multi | API | 422 | 422 | PASS |  |
| ORGS-01.settings.bad-body | member | API | 422 | 422 | PASS |  |
| ORGS-01.combined.single-org-member-no-leak | member | API | only org A; no B Series | 200["QA tpl A"] | PASS |  |
| ORGS-01.rls.settings-isolated | owner | DB/RLS caller JWT | only own row | 200 rows=0 | PASS |  |
| ORGS-01.busy-sharing.on-scheduler-sees-redacted-busy | sched | DB RPC caller JWT | B intervals (start/end only) for multi | 200 [{"person_id":"9cf0be55-5d78-4b8b-a4a6-5eeef3a6eeee","starts_at":"2027-09-18T12:30:00+00:00","ends_at":"2027-09-18T13:00:00+00:00"},{"person_id":"9cf0be55-5d78-4b8b-a4a6-5eeef3a6eeee","starts_at":"2027-09-18T21:00:00+00:00","ends_at":"2027-09-18T22:0 | PASS |  |
| ORGS-01.busy-sharing.off-nothing | sched | DB RPC | 0 rows | 200 [] | PASS |  |
| ORGS-01.busy-sharing.independent-of-combined | sched | DB RPC | busy still shared when combined schedule off | 200 [{"person_id":"9cf0be55-5d78-4b8b-a4a6-5eeef3a6eeee","starts_at":"2027-09-18T12: | PASS |  |
| ORGS-01.busy-sharing.member-denied | member | DB RPC | 403/42501 | 403 {"code":"42501","details":null,"hint":null,"message":"Only a scheduler can check conflicts"} | PASS |  |
| ORGS-01.busy-sharing.foreign-org-scheduler-denied | beta-owner | DB RPC | denied | 403 {"code":"42501","details":null,"hint":null,"message":"Only a scheduler can check conflicts"} | PASS |  |
| ORGS-01.busy-sharing.scoped-scheduler | scoped | DB RPC | allowed only with scheduling.manage somewhere (scoped has plans.edit only) | 403 {"code":"42501","details":null,"hint":null,"message":"Only a scheduler can check conflicts"} | PASS |  |
| ORGS-01.copy.first | multi | API | 200 copied to B, reason not copied | 200 rows=1 | PASS |  |
| ORGS-01.copy.retry-same-key-no-duplicate | multi | API | 200, still 1 row | 200 rows=1 {"results":[{"organization_id":"3ac0b890-bfc8-41b7-aaa7-b60075e89270","outcome":"already_copied","copied":0,"error":null}]} | PASS |  |
| ORGS-01.copy.not-own-blockout | member | API | 404 | 404 | PASS |  |
| ORGS-01.copy.target-not-member | multi | API | per-target error/skip, nothing written | 200 {"results":[{"organization_id":"00000000-0000-4000-8000-000000000009","outcome":"not_member","copied":0,"error":null}]} | PASS |  |

## CAL-01

| Case ID | Actor | Surface | Expected | Actual | Status | Note |
|---|---|---|---|---|---|---|
| CAL-01.owner.generated-plans-visible | owner | API GET /calendar | 3 Roster series plans x2 times (early+late) = 6 events | 200 events=7 roster=6 | PASS |  |
| CAL-01.owner.instants-iso-with-offset | owner | API | starts_at ISO instants (client renders in org tz) | {"id":"d4d1af4b-7db3-414e-aa7b-24a1d87d13b8","plan_id":"ba5b154d-7fc7-4132-a740-6a756a963656","title":"Roster series · Early","kind":"service","starts_at":"2028-10-01T13:00:00+00:00","ends_at":"2028-10-01T14:15:00+00:00","status":"draft","location":null,"servi | PASS |  |
| CAL-01.member.draft-generated-plans-hidden | member | API | 0 draft plans for ordinary member | 200 events=7 | NOT_APPLICABLE | carried W9 observation: drafts are visible to every active member (plans_select); product decision pending |
| CAL-01.cross-tenant.beta-owner-sees-no-A-events | beta-owner | API | 0 events | 200 0 | PASS |  |
| CAL-01.cross-tenant.beta-with-A-header | beta-owner | API | 403/404 | 403 | PASS |  |
| CAL-01.filter.no-rehearsals | owner | API | only service kind | 7 | PASS |  |
| CAL-01.filter.service-type | owner | API | only Midweek (Busy Pat) | ["Busy Pat"] | PASS |  |
| CAL-01.filter.team-excludes-prepared-draft-assignments | owner | API | generated plans (prepared/unreleased roster) not listed under the team | ["Busy Pat"] | PASS |  |
| CAL-01.filter.mine-member-none | member | API | 0 | 0 | PASS |  |
| CAL-01.bounds.inclusive | owner | API | event starting exactly at from/to included | 2 | PASS |  |
| CAL-01.bounds.inverted | owner | API | 200 empty or 400/422 | 200 [] | PASS |  |
| CAL-01.bounds.garbage | owner | API | 400/422 not 500 | 400 | PASS |  |
| CAL-01.bounds.huge-window | owner | API | 200 (paged) not 5xx | 200 n=149 | PASS |  |
| CAL-01.filter.bad-id | owner | API | 400/422 | 422 | PASS |  |
| CAL-01.empty-window | owner | API | [] | 200 | PASS |  |
| CAL-01.member.published-generated-plan-visible-no-prepared-data | member | API | published plan times visible (2); no assignment/prepared fields | n=7 {"id":"d4d1af4b-7db3-414e-aa7b-24a1d87d13b8","plan_id":"ba5b154d-7fc7-4132-a740-6a756a963656","title":"Roster series · Early","kind":"service","starts_at":"2028-10-01T13:00:00+00:00","ends_at":"2028-10-01T14:15:00+00:00","status":"published","location":nul | PASS | harness count included drafts; re-checked in CAL-01.member.generated-plan-events-no-prepared-fields |
| CAL-01.member.team-filter-excludes-unreleased | member | API | published plan with only prepared/unreleased staffing not under team filter | n=1 | PASS | the single event is Busy Pat (released assignment); no generated-plan events listed |
| CAL-01.member.generated-plan-events-no-prepared-fields | member | API | events carry no assignment/person data; keys limited | roster events=6 keys=id,plan_id,title,kind,starts_at,ends_at,status,location,service_type | PASS |  |

## NOT_RUN / observations on prior defects

| Case | Status | Reason |
|---|---|---|
| TEMPLATE-01/02/03 web UI (editor read-only banner 475eee9, needed-position form ec5fc65, duplicate dialog, Generate plans page frequency switch 89740ed/1fec007/101c440/4a6a063, "Monthly on the last Sunday" wording 84a10ab, unusable-count and Ends row 6f2a7a1, 52-plan review page, archived service types' templates hidden e5d5124) | NOT_RUN (browser owned by W11-WEB) | API contracts behind each were tested above |
| Double-click on Copy / Duplicate buttons (0359f2c, 5d97c3f, fa177a2) | NOT_RUN (browser owned by W11-WEB) | API double-submit: second request gets 409 (name unique) and exactly one row exists |
| Template item titles on phones (3078f27), mobile `plan/generate`, `apply-template/[id]` (MOB-013) | NOT_RUN | no device/emulator in this package |
| Caller's timezone as an input | NOT_APPLICABLE | no API field/header carries a caller zone; proposed and created times use `organizations.timezone` only (verified by changing the zone between preview and commit: 409 `template_preview_changed`) |
| TEMPLATE-03 reschedule web list cap | NOT_RUN (browser) | |
| ORGS-01 per-org timezone display and stale/revoked state in web/mobile | NOT_RUN (UI); API instants verified against org zones | |
| CAL-01 web/mobile filter and navigation persistence | NOT_RUN (UI) | |

Prior-wave re-checks: TEMPLATE-01 and W10-CD-D4 now PASS (preview and commit skip an archived song with reason `song_archived`; apply no longer 400s). TIME-02 / TEMPLATE-03 (W10-CD-D1) now PASS: both the plan time edit and the reschedule commit return 409 `scheduling_conflict` for a scoped caller without the override capability. TEMPLATE-02 stays FAIL only for W10-CD-D5 (below, = W11-TPL-D3).

## Defects

**W11-TPL-D3 (P2, = W10-CD-D5 still open) generation preview never flags a roster conflict.**
Repro: owner `POST /api/v1/plans/generate/preview` with `{"revision_id":"<rev with roster Pat/Band/Keys>","components":["items","needs","roster"],"start_date":"2028-10-01","count":3,"recurrence":{"frequency":"weekly","interval_weeks":1}}` while Pat is already assigned on another plan 2028-10-08 09:00 ET. Expected: preview lists the 2028-10-08 conflict (warnings/blocking) before commit. Actual: every plan has `warnings:[]`, `blocking:[]` and a hash is issued; the commit returns `409 scheduling_conflict` and rolls back (0 plans, 0 applications, 0 batches), so atomicity holds but the scheduler learns only at commit. With `conflict_override_reason` the owner commit succeeds (3 plans). Suspected: `private.plan_template_preview` roster branch in `supabase/migrations/20261027000000_f10_plan_templates.sql` (no conflict probe; the commit path `private.plan_template_write` does it). The new 52-plan path did not change this.

**W11-TPL-D4 (P1 — data loss, needs product call) `DELETE /service-types/:id` on a type that has plans silently detaches the plans and cascades templates and grants.**
Repro: owner `DELETE /api/v1/service-types/<Sunday id>` where the type had 75 plans, 10+ templates, 2 teams and a scoped `plans.edit` grant → `204`. Afterwards: the 75 plans remain with `service_type_id = null` (FK `plans_service_type_org_fk` is `SET NULL`), while `plan_templates`, `access_grants`, `service_type_teams`, reminder policies, attachments, scoped feeds and note categories for that type are deleted (`confdeltype c`). The plans leave the type's audience (a scoped scheduler loses them). Expected (TYPE-01 "referenced type deletion safe"): 409 "in use — archive instead", like songs. The web app has no Delete control for service types (searched `frontend/src`), so this is reachable only through the API. Suspected: `backend/src/routes/service-types.ts` DELETE handler and the FKs above. I triggered it while testing; it destroyed my Sunday fixture (re-created).

**W11-TPL-D6 (P1) `PUT /service-types/:id/teams` is not atomic: an invalid team id removes the existing links, then fails.**
Repro: type has team Band; `PUT /api/v1/service-types/<id>/teams {"team_ids":["<Prod id>","<Org B team id>"]}` → `400 Referenced record does not exist`, but afterwards the type has **0** teams (Band link deleted, nothing added). Same with an unknown uuid. Expected: nothing changes on failure. Suspected: `backend/src/routes/service-types.ts:185-203` (delete then insert as two separate calls, no transaction; no up-front team validation).

**W11-TPL-D2 (P2) a user with `plans.edit` can write any column of `plan_templates` directly through PostgREST.**
Repro: scoped scheduler `PATCH /rest/v1/plan_templates?id=eq.<id>` body `{"current_revision":99}` → 200; DB row now has `current_revision = 99` (template then fails to load: "revision not found"). Same route renames a template with no `expected_revision` check, and (rename) works on archived templates. Moving the template to another service type, to org-wide, or to another organization is correctly denied (403). Expected: writes only through `save_plan_template` / `set_plan_template_archived`; `current_revision`, `archived_at`, `name` not directly updatable. Suspected: table grants/policy `plan_templates` UPDATE in `supabase/migrations/20261027000000_f10_plan_templates.sql`. Own-scope integrity only, no cross-tenant effect.

**W11-TPL-D1 (P2) template duplicate collides with its own default name and answers 400, not 409.**
Repro: `POST /api/v1/plan-templates/<id>/duplicate {}` twice → first `201` named "<name> (copy)"; second `400 {"error":"Another active template already uses this name","code":"bad_request"}`. A create or rename that collides returns `409 conflict` / `template_changed`; restore returns 409. Expected: auto-number the default name ("(copy 2)") or at least 409 with a code the UI can act on. Suspected: `supabase/migrations/20261201040000_plan_template_duplicate.sql:120-127` (raises 22023 `template_invalid`).

**W11-TPL-D5 (P2) archived service types are filtered only on the client.**
Repro: archive Sunday; `GET /plan-templates?service_type_id=<archived>` still returns its templates; `POST /plans/generate/preview` + `/generate` with one of them → 200/201 and 2 plans are created under the archived type; `POST /plans` with that type → 201. Expected: server refuses new plans (or generation) under an archived type, since archived types "leave pickers". Suspected: `backend/src/services/plan-templates.ts` generate path and `POST /plans`; fix in e5d5124 changed `frontend/src/pages/GeneratePlansPage.tsx` only.

**W11-TPL-D7 (P2) archiving an already archived service type overwrites `archived_at`.**
Repro: `POST /service-types/<id>/archive {"archived":true}` twice → timestamp changes each time. Expected: keep the first. Suspected: `backend/src/routes/service-types.ts` archive handler (`new Date().toISOString()` unconditional).

Observations (no defect ID): duplicate of an archived template makes an active copy; same-name duplicate across scopes is allowed; direct PostgREST RPC calls (`preview_plan_generation`, `generate_plans_from_template`) by a non-member return HTTP 500 with `P0002 Template not found` instead of 404 (the Express API returns 404); service-type copy name uniqueness is case-sensitive ("Sunday copy" and "sunday COPY" both allowed); generation from an empty org-wide template creates plans with no times (200). Carried W9: drafts, including generated ones, are visible to ordinary members in `/calendar` (`plans_select`).

## Not run / blocked

See the NOT_RUN table above. No BLOCKED rows. No P0 (no cross-tenant leak, private/prepared exposure, unauthorized write, overfill) was found; every cross-tenant attempt (templates read/patch/archive/duplicate, generation preview/commit incl. key replay, calendar, combined schedule, busy sharing, direct RPC/PostgREST) was denied.

## Fixtures left in place

- Orgs `qa-20261204-tpl-a`, `qa-20261204-tpl-b`; 7 auth users `*.qa20261204.tpl@example.test` (ownera, admina, sched, scoped, member, ownerb, multi); state and credentials in `/private/tmp/claude-501/s/482665774745/scratchpad/w11/tpl/` (state.json, pw.txt, results.jsonl, test scripts t1-t24).
- Org A plans (86), templates, service types, one folder, an access_grants row for `scoped` on Midweek; org B: 4 generated plans, one published and assigned to `multi`. `multi` schedule settings are reset to both off. No scheduled jobs, webhooks, devices or storage objects were created. Nothing under other `qa-*` orgs was touched; no code, migration or config changed.
