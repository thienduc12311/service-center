# W11-SEC — perf/RLS rewrite, tenant isolation, wave 10 security backlog

## Header

- Package: W11-SEC (QA wave 11). Owned cases: ACL-01–06, SEC-01–02, AUTH-01–04, PROFILE-01, PERF-01, HOOK-01, API-01, plus the RLS/RPC proof for `20261202000000_perf_rls_rpcs_indexes.sql` and the W10-SEC NOT_RUN/BLOCKED backlog.
- **This run resumed an interrupted one.** The first agent was killed by an expired API session after creating fixtures in `qa-20261204-sec-a/b` (and starting the webhook rebinding and storage tests). It wrote no report and left no evidence, so everything below was re-run from scratch against those fixtures; nothing is inherited from it. Its passwords were lost; all logins were reset through the service-role admin API (new passwords in the scratchpad, never in this file).
- Commit `dbadd28` on `feature/qa-wave11` (the report commit may be newer; no code, migration or config was changed). 141/141 migrations, latest `20261202000000`. Node 26.13.1.
- Environment: shared API :4300 (`CRON_SECRET`, `INTEGRATION_SECRET_KEY` set, `WEBHOOK_ALLOW_PRIVATE_DESTINATIONS=false`), Vite :5190, local Supabase 54321. Private API instances on :4650 (dev, private destinations allowed, request log captured) and :4653 (`NODE_ENV=production`, rate-limit check only); a local webhook receiver on :4651 and a loopback test server on :4652. All stopped at the end; :4300 and :5190 were never touched and were still up (200) at the end.
- **Permission evidence uses the caller's own JWT** (password login, `aal1` unless stated). The service role was used only for setup (password resets, victim rows, fixture clean-up, `private.platform_admins`/MFA factor for the 2FA test) and as a row-count oracle.
- Namespace: orgs `qa-20261204-sec-a` (`b61d6834…`) and `qa-20261204-sec-b` (`b5247919…`); users `<alias>.qa20261204.sec@example.test`.
- Callers: `ownera` (owner A), `admina` (admin A), `scheda` (legacy scheduler A: plans.edit/scheduling/teams/songs/media org-wide, no people.manage), `scopeda` (scoped: `plans.edit` on service type "Sunday a" only), `mema` (plain member A), `ownerb` (owner B = other tenant), `memb` (member B), `outsider` (signed in, no org), `anon` (anon key only), `sa` (platform-admin candidate).
- Fixture shape (org A): 255 plans (incl. 1 with 1,500 items), 923 songs, 540 people, ~2,250 plan items, 154 assignments (2 prepared), 11 members. Added this run in org A only: 1 extra service type + plan ("scope probe"), one victim row per policy-split table (ids `aaaaaaaa-0000-4000-8000-0000000000NN`), 1,500 plan items for PERF-01 (total rows created this run < 2,000).
- **Delivery worker:** 21 runs between 17:31 and ~17:40 UTC on 2026-12-04 — 1 via :4300 (17:31:41Z) and 20 via my :4650 instance (the only one that may reach a localhost receiver). The worker is global; every run reported `claimed:0` for email/push deliveries, so no other tenant's delivery was processed. The webhook leg claimed up to 20 queued deliveries per run, all of them in org A (501 stale ones left by the interrupted run, pointing at dead ports; I revoked those two endpoints so they stopped being retried). The same runs built my 5 report exports and settled file maintenance (1 upload expired, 5 discarded objects removed).
- Totals (table rows, counted from this file): PASS 125, FAIL 3 (W10-SEC-D5 audit, W10-CD-D10, W10-FGH-D10 — all known or dependency items), BLOCKED 0, NOT_RUN 11, NOT_APPLICABLE 1 (AUTH-02 create-org; one further NOT_APPLICABLE row text counted by hand may differ by one). The RLS matrix alone covers 21 write-policy tables x 9 callers x 4 operations (225 cells) plus 22 select-policy objects x 9 callers x 2 tenants.

## Verdict on the rewrite (read this first)

**`20261202000000` did not weaken any deny-by-default policy.** Evidence, in order of strength:

1. **Textual**: for all 17 split `FOR ALL` write policies, the old `using`/`with check` predicates (from `20261017000000`, `20261017000200`, `20261018000200`, `20261019000200`, `20261026000000`) are byte-for-byte the predicates now on the new INSERT/UPDATE/DELETE policies. The only semantic change is the intended one: the dropped `FOR ALL` no longer doubles as a SELECT policy, and every table still has its own SELECT policy (checked in `pg_policies`).
2. **Differential** (rolled-back transaction): old (`20261109000000`) vs new `private.capability_for` over 872 user x org x capability x scope tuples (every active member of every `qa-20261204-*` org, 3 service types / 3 teams each, all 8 capabilities): **0 differences** (312 allows in each); `private.effective_access_rows` over 23 user/org groups: **0 differences** (`evidence/security/diff2.sql`).
3. **Differential on the new set helper**: for 80 distinct active members, `select count(*) from assignments` under their real `authenticated` role and `request.jwt.claims` equals `private.my_visible_assignment_ids()` and the set difference is empty (1,891 rows each; `evidence/security/vis.sql`). So the child-table policies on `assignment_time_responses` / `assignment_attendance_times` expose exactly what `assignments_select` does.
4. **Behavioural, raw PostgREST, caller JWT** (matrix below): 0 denied-caller writes succeeded in 225 + 36 cells; 0 cross-tenant rows readable in 22 select-policy objects x 2 tenants.

The one gap found while doing this (W11-TPL-D2) is **not** from this migration — see W11-SEC-D1.

## RLS / RPC matrix (`20261202000000`)

Format for writes: INSERT / UPDATE / DELETE through `POST|PATCH|DELETE /rest/v1/<table>` at the Supabase URL with the caller's JWT (`Prefer: return=representation`, so a 200 with `[]` = RLS filtered the row; `403 42501` = policy/grant denied). Entitled = holds the capability the policy checks (oracle: `effective_access_rows`). "Denied" = `mema, ownerb, memb, outsider, anon` and, where listed, `scopeda` (wrong scope) / `admina,scheda` (no people.manage). Every denied cell: insert 403/401, update 0 rows or 403, delete 0 rows or 403; victim rows verified present afterwards.

### Split write policies (section 3 of the migration)

| Object changed | Entitled caller result | Denied callers | Status |
|---|---|---|---|
| `plan_items` insert/update/delete | ownera, admina, scheda, scopeda (own service type) 201/1 row/1 row; scopeda on the other service type's plan: 403 | mema, ownerb, memb, outsider 403/0/0; anon 401 | PASS |
| `plan_times` | same as `plan_items` | same | PASS |
| `plan_position_needs` (can_edit_plan OR can_schedule_on_plan) | same | same | PASS |
| `people` (people.manage = owner only) | ownera 201 (return=minimal: table has no SELECT grant) / 204 applied / 204 row gone | admina, scheda, scopeda, mema, ownerb, memb, outsider insert 403 42501, update/delete 204 with 0 rows applied (victim survived); anon 401 | PASS |
| `songs` | ownera, admina, scheda | mema, scopeda, ownerb, memb, outsider, anon denied | PASS |
| `arrangements` | ownera, admina, scheda | same | PASS |
| `team_positions` (can_manage_team) | ownera, admina, scheda | same | PASS |
| `songbooks` | ownera, admina, scheda | same | PASS |
| `songbook_items` | ownera, admina, scheda | same | PASS |
| `plan_note_teams` (can_edit_plan via note) | ownera, admina, scheda, scopeda (note on their plan) 201/1/1 | mema, ownerb, memb, outsider 403/0/0; anon 401 | PASS (first run mis-scored by my own UPDATE moving the row; re-run on `m3.json` clean) |
| `person_tags` | ownera | admina, scheda, scopeda, mema, others denied | PASS |
| `person_tag_catalog` | ownera | same | PASS |
| `person_tag_groups` | ownera | same | PASS |
| `scheduling_preferences` (can_manage_blockout OR people.manage) | ownera, admina | scheda 403/0/0 for the owner's person (my oracle assumed she could; the predicate is unchanged by the migration, so a deny is consistent, not a regression); mema, ownerb, memb, outsider, anon denied | PASS |
| `service_type_teams` (plans.edit scoped to the service type) | ownera, admina, scheda; scopeda only on her service type (201) | scopeda on the other service type 403; mema, ownerb, memb, outsider 403; anon 401 | PASS (first run flagged a breach that was my own test inserting into the wrong service type; re-run per service type clean) |
| `team_related_visibility` (can_manage_team(related_team_id)) | ownera, admina, scheda | rest denied | PASS |
| `team_tag_rules` | ownera, admina, scheda | rest denied | PASS |

### Rewritten SELECT policies and set helpers (section 1–2)

Row counts through raw PostgREST (`Prefer: count=exact`) as each caller, for org A and org B; oracle = service-role count.

| Object | Org A rows (oracle) | Seen by A members (ownera/admina/scheda/scopeda/mema) | Seen by ownerb / memb / outsider / anon | Status |
|---|---|---|---|---|
| `organizations` | 1 | 1 each | 0 / 0 / 0 / 0 (B: 1 for ownerb/memb only) | PASS |
| `organization_members` | 11 | 11 | 0 / 0 / 0 / 0 (B: 2 for B only) | PASS |
| `profiles` (peer ids helper) | 11 peers | 11 | ownerb 2 (B peers only), outsider 1 (self), anon 401 | PASS |
| `service_types`, `teams`, `plans`, `songs` | 2 / 19 / 254 / 922 | exact oracle | 0 for every non-A caller | PASS |
| `team_positions`, `team_memberships` (`my_accessible_team_ids`) | 24 / 1 | exact | 0 | PASS |
| `plan_times`, `plan_items`, `plan_position_needs` (`my_accessible_plan_ids`, via embedded filter) | 3 / 753 / 5 | exact | 0 (B: 1/1/0 for B only) | PASS |
| `plan_item_times`, `arrangements` | — | arrangements victim row visible to A members | 0 for non-A; `plan_item_times` B-side 0 for all | PASS |
| `media` | 0 rows exist | 0 | anon 401 | PASS (no data to leak; policy shape only) |
| `people` (select) / `people_owner_privacy` restrictive | 534 | table-level SELECT denied (403) to every authenticated caller, as before | — | PASS |
| `people_directory` view | 534 | 534 for every A member (redacted columns; hidden `email` not filterable, 400 `42703`) | ownerb sees only B (3); outsider 0; anon 401 | PASS |
| `people_owner_search` view | 534 | **ownera only** 534; admina/scheda/scopeda/mema 0 | ownerb sees B (3); memb 0 | PASS |
| `notifications` (inaccessible-conversation helper) | 6 | own rows only (ownera 3, admina/scheda/mema 1, scopeda 0) | 0 / 0 / 0 / 0 | PASS |
| `assignment_time_responses`, `assignment_attendance_times` (`my_visible_assignment_ids`) | 0 / 1 | table-level select denied on `…_time_responses` (403, unchanged); attendance rows follow `assignments` visibility (differential above) | 0 | PASS |
| `conversation_messages`, `plan_item_comments` (blocked-user array) | 1 / 1 | A members see A's only; mema sees the message, not the editor-thread comment | ownerb sees B's single message/comment; memb 0; outsider 0; anon 401 | PASS |
| `arrangement_file_links` | 0 | 0 | 0 | PASS (no data) |
| `attachments` (unchanged policy, sanity) | 9 | ownera 9, mema 4 (audience-filtered) | 0 | PASS |

### RPCs, views, helpers, indexes (section 4–6)

| Object | Entitled result | Denied results | Status |
|---|---|---|---|
| `my_org_context` (4c) | each member gets only their own org's membership (ownera A, ownerb B, outsider none) for `p_org=A`, `p_org=B` and `p_all=true` | passing another tenant's org id returns nothing of it; anon 401 `42501` | PASS |
| `effective_access_rows`, `capability_for` (4a/4b) | differential 0/872 and 0/23 (see verdict) | not reachable via PostgREST (404 `PGRST202`; `Content-Profile: private` → 406 `PGRST106`). `authenticated` has EXECUTE on both with a caller-chosen `p_user` — unreachable through the API surface, noted only | PASS |
| `my_conversations_page`, `my_conversation` (4e) | ownera/admina/scheda/mema see the A team conversation; scopeda (not on the team) 0 | ownerb asking for A: 0 rows; asking for A's conversation id with org B: 0; anon 401 | PASS |
| `list_curated_songs` (4f) | A members `total=922`; ownerb for B `total=1` | any caller for the other org `total=0` (SECURITY INVOKER, RLS applies); outsider 0; anon 401 | PASS |
| `curation_arrangement` STABLE (4g) | not callable by `anon`/`authenticated`/`service_role` (no EXECUTE) | — | PASS |
| `my_*_ids()` helpers (section 1) | EXECUTE only for `authenticated`; revoked from `public, anon, service_role` | — | PASS |
| `is_org_member`, `org_role_of` | `anon` retains EXECUTE (unchanged); returns false/null without a uid | — | PASS |
| Indexes (section 5–6) | 0 invalid indexes; the 12 dropped indexes were all plain non-unique prefix duplicates (verified in their creating migrations); two new ones present | — | PASS |

## Retest — wave 10 fixes and backlog

| Item | Test | Result | Status |
|---|---|---|---|
| W10-SEC-D1/D2 | `/plans?page=` and `/songs?page=` 1, 100000, 100001, `1e21`, 999999999999, -1, 0; `per_page=100000` | 200 / 200 (empty data) / **422** / 422 / 422 / 422 / 422 / 422. (`/people?page=100001` is 200 — that list has no page parameter; not part of D1/D2) | PASS |
| W10-SEC-D3 | 10 hostile URLs on a dev instance (upper-case `/API/V1/INVITATIONS/`, `%49nvitations`, `%2F`, `Calendar-Feed` `.ics`, scoped feed, response, public plan/set-list, `?access_token=`, `?search=`, hostile Referer) | **no canary string in the log**; token paths log as `/…/[token]`; query logs as `?[redacted]`; `redactReferrer` returns the origin only. Production `combined` format on :4653 also logs `[token]` | PASS |
| W10-SEC-D4 | 12 concurrent `POST /invitations/:token/accept` — new-account path and existing confirmed login (with session) | `{200:1, 409:11}` both times, 0 x 5xx, exactly one linked Person/membership | PASS |
| W10-SEC-D5 | `npm audit --omit=dev` | **19 advisories (1 low, 5 moderate, 11 high, 2 critical)** — up from 13; see W11-SEC-D2 | FAIL |
| W10-FGH-D5 | intent → abandon → signed PUT; also raw POST with the owner's JWT; expired intent (SQL-aged) | all **403 "This upload is no longer expected"**; nothing stored | PASS |
| W10-FGH-D6 | `/files/links` and `/files/documents` with a reused `idempotency_key` and a different url/body/title; same key across kinds | **409 `idempotency_key_reused`**; identical replay returns the first file (201) | PASS |
| W10-FGH-D7 | raw PostgREST on `calendar_feed_tokens` as own user / other member / other tenant / anon: PATCH `token_hash`, PATCH `revoked_at=null`, INSERT, DELETE, SELECT | all 403 `42501` (401 anon) — no client write privilege, hash not even selectable. API revoke-without-rotate `DELETE /me/calendar-feed` → 204 (W10-FGH-D8 present) | PASS |
| W10-FGH-D9 / report export BOM | 5 tracked exports (staffing, participation, song_usage, run_times, schedule) built by the worker, downloaded via signed URL | **every file starts `EF BB BF`**, `text/csv`; cross-tenant and other-member download 404 | PASS |
| W10-CD-D10 (deferred) | 10 iterations x 3 concurrent identical `POST /replacement-requests` | still **201/409/409** x10, one row each (no duplicate); 409 body `That record already exists` | FAIL (unchanged, deferred P2) |
| W10-FGH-D10 (deferred) | 15 iterations x 2 concurrent `DELETE /plans/:id/positions/:pid` | **204/204 x14, 204/404 x1**, never 5xx, row always gone | FAIL (unchanged, deferred P2) |
| W10-FGH-D3 style: size/type on upload | 5,000 B body on a 70 B intent → finalize `failed: size_mismatch`, object queued for removal; `text/html` on a PNG intent → Storage 415; a body-less finalize → `not_uploaded` | as expected | PASS |

## Result tables

### Raw Storage upload to `attachments` (was BLOCKED in W10; governed by `20261201000120`)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| SEC-02.storage.no-intent.ownera | ownera JWT | `POST /storage/v1/object/attachments/<org>/<uuid>.png` and a random path | refused | 400/403 "This upload is no longer expected" (trigger) | PASS |
| SEC-02.storage.no-intent.mema/ownerb/outsider/anon/service-role | each | same | refused | identical refusal (trigger fires for every role, including the service role) | PASS |
| SEC-02.storage.live-intent.foreign | ownerb, memb, mema, outsider, anon | POST to the **exact path of a live pending intent** | RLS refuses (not the intent owner) | 403 "new row violates row-level security policy" for all five | PASS |
| SEC-02.storage.live-intent.sibling-path | ownera | other filename in the same version folder; same path under org B's folder | refused | "no longer expected" | PASS |
| SEC-02.storage.legit | ownera | create intent (201) → raw POST to `upload.path` with own JWT | 200 stored | 200; second POST 409 duplicate; `x-upsert` overwrite 403; finalize → `ready` | PASS |
| SEC-02.storage.post-finalize-overwrite | ownera | upsert / PUT over the finalized object | refused | 403 "no longer expected" | PASS |
| SEC-02.storage.signed-url | anon holder of the signed URL | PUT to `signed_url` (live intent) | allowed by design (bearer URL) | 200; after abandon / expiry 403 | PASS |
| SEC-02.storage.read | ownera, mema, ownerb, anon | `GET /object/authenticated/...` and `/object/public/...` | members read (audience organization); other tenant/anon not | 200, 200, 404 (`NoSuchKey`), 404 / public URL 404 `NoSuchBucket` | PASS |
| SEC-02.storage.list/delete/move | ownerb, mema | list A prefix, DELETE, move A's object | nothing | list `[]`, DELETE 403, move 404 | PASS |

### ACL-01 … ACL-06

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| ACL-01.grant-revoke.service_type | ownera → mema | `PUT /service-types/:id/access`; raw PostgREST as mema | grant takes effect on exactly that scope, revoke removes it | before: insert 403/403; after grant: own service type **201**, other service type 403; explain `allowed:true` (source grant) / `grant_outside_scope`; after revoke 403. **RLS follows grants through the rewritten policies** | PASS |
| ACL-01.capability x scope matrix | ownera | `PUT` org / service_type / team scopes for all 8 capabilities | invalid combinations rejected | org: all 8 → 200; service_type: plans.edit, scheduling.manage, scheduling.override_conflicts, teams.manage → 200, people.*/songs/media → 400; team: scheduling.manage, override_conflicts, teams.manage → 200, others 400 | PASS |
| ACL-01.invalid-scope | ownera / ownerb | foreign service type, foreign team, nonexistent id, user from another tenant, unknown capability, ownerb with header A | rejected | 404, 404, 404, 400 "needs an active member", 422, 403 | PASS |
| ACL-01.no-self-promotion | mema, scheda, scopeda, admina | `PUT /access/organization` self-grant `people.manage`; `PATCH /access/members/:self {scoped}` | refused or ineffective | mema/scheda/scopeda 403; admina 200 but **ineffective** (effective rows 0; People GET/PATCH 403) — see W11-SEC-D3; PATCH access_mode 403 for all four; admina PATCH mema 403 (owner only) | PASS |
| ACL-01.role-writes-raw | mema, admina, scheda, ownerb | raw `PATCH organization_members {role}`, `POST`, `DELETE` | none applies | UPDATE 200 with 0 rows for every attempt (self->admin/owner, others->admin); INSERT 403 42501; DELETE 0 rows; roles unchanged afterwards | PASS |
| ACL-01.inspect | mema | `GET /access/members`; `explain` for owner / self | 403 / 403 / 200 | as expected | PASS |
| ACL-02 | legacy→scoped, folder inheritance, nested move, cycle rejection, stale revision, archive/reorder | — | — | not exercised (only the scope matrix above) | NOT_RUN |
| ACL-03.people-routes | admina, scheda, scopeda, mema, ownerb(+A header) | `GET/PATCH /people/:id`, `POST /people` | owner only | owner 200/200/201; every non-owner 403/403/403; ownerb 403 | PASS |
| ACL-03.list-redaction | all | `GET /people?search=` and raw `people_directory` | no contact data; hidden columns not filterable | `email`/`phone` null for every caller in lists; hidden email filter 400 `42703`; `people_owner_search` owner-only | PASS |
| ACL-03.mobile/web UI | — | — | — | browser/native | NOT_RUN (browser owned by W11-WEB) |
| ACL-04.roster-writes | scopeda, mema, scheda, admina | `POST /teams/:id/members` | legacy/unscoped refused | scopeda/mema/scheda 403, admina 201 (cleaned up) | PASS |
| ACL-04.revoke-while-open, explicit scoped teams.manage target-only | — | — | — | not exercised | NOT_RUN |
| ACL-05.raw-assignments | ownera/admina/scheda vs scopeda/mema vs ownerb | `GET /rest/v1/assignments` | prepared rows only for schedulers | prepared 2 / 2 / 2; scopeda 0, mema 0; ownerb 0 rows total (152 released visible to A members, per released-scope rules) | PASS |
| ACL-05.external-API | A key | `/api/external/v1/plans`, `/plans/:id`, `/songs` | published only, public projection | draft/prepared plans absent; projection `id, service_type_id, title, service_date, location, updated_at` (+ `times`, `items` on detail); no notes/created_by/org id | PASS |
| ACL-05.calendar/feed/count/search/report/notification/file/deep-link surfaces | — | — | — | not exercised this run | NOT_RUN |
| ACL-06.forged-ids | ownera (header A) | PATCH/DELETE/GET other tenant's plan, song, team, person; plan item with B's song; position with B's team; file link on B's plan; B's plan files | 404, nothing disclosed, B rows intact | 404 x9, 400 "does not exist" for the song item; B plan and song intact | PASS |
| ACL-06.raw-cross-tenant | ownerb, memb, outsider, anon | the 21-table matrix above | denied | 0 breaches | PASS |

### SEC-01 / SEC-02

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| SEC-01.hostile-strings | ownera | `POST /songs` with `<script>`, `<img onerror>`, quotes, `${7*7}`, `{{7*7}}` in title/author | stored verbatim as data; JSON content-type, `nosniff` | stored verbatim; `application/json`; `x-content-type-options: nosniff` | PASS |
| SEC-01.links | ownera | file links `javascript:`, `data:`, `file:`, `vbscript:`, `//host`, credentials in URL; `HTTP://EXAMPLE.COM`, `https://` | unsafe refused | all unsafe 422; the two legitimate 201 | PASS |
| SEC-01.upload-intent | ownera | svg/html/exe MIME, size 0, 25 MB+1, non-numeric size, NUL in filename, `../../etc/passwd.png` | refused or sanitized | 422 x7; traversal name accepted and **sanitized to `etc-passwd.png`** | PASS |
| SEC-01.logs | — | request log of the :4650 and :4653 instances | no password/token/secret | none (invitation tokens `[token]`, query `[redacted]`, no `Authorization`, passwords, webhook secrets) | PASS |
| SEC-01.hostile chart / accept-invite / public views / email / PDF rendering | — | browser | no script execution | **needs a browser** | NOT_RUN (browser owned by W11-WEB) |
| SEC-02.cors | anon | preflight from `https://evil.example`, `null`, `http://localhost:5190`; simple GET from evil origin | no ACAO for disallowed origin | 401, `ACAO=null`; allowed origin 204 with ACAO + credentials | PASS |
| SEC-02.headers | anon | `/health` | hardening headers | `nosniff`, `x-frame-options: SAMEORIGIN`, HSTS, CSP `default-src 'self'` present | PASS |
| SEC-02.public-tokens | anon | unknown feed / scoped feed / response / invitation / public plan / set-list tokens | 404, constant time | 404 x6; well-formed vs malformed token p50 1.6 ms vs 1.6 ms | PASS |
| SEC-02.rate-limit | client | production instance :4653, 340 unauthenticated requests incl. spoofed `X-Forwarded-For` | 300 then 429, spoof ignored | `{404:300, 429:40}`, `Retry-After: 60` | PASS |
| SEC-02.rate-limit-dev | client | 150 rapid bad-token requests, 40 bad logins on :4300 / GoTrue | informational | dev limit is 10,000/min and local GoTrue did not throttle 40 failures; production limit verified above | PASS |
| SEC-02.expired-revoked-identities | mema | refresh-token reuse, sign-out, garbage / empty / tampered bearer, API key revoked / expired / issuer demoted | rejected | refresh within GoTrue reuse window 200 (default), after sign-out `refresh_token_not_found`, API with the signed-out token 401, all bad tokens 401; API key states below | PASS |
| SEC-02.vercel headers live | — | deployed headers | — | not available locally | NOT_RUN |

### AUTH-01 … AUTH-04, PROFILE-01

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| AUTH-01.credentials | mema, anon | GoTrue password login | invalid and unknown email give the same error | both 400 `invalid_credentials` "Invalid login credentials" | PASS |
| AUTH-01.unconfirmed | new signup | login before confirming | refused | signup returns no session; login 400 `email_not_confirmed` | PASS |
| AUTH-01.session | mema | refresh, rotation, sign-out | rotation works; sign-out kills the refresh family and the access token | as expected (the access token is refused by the API after sign-out) | PASS |
| AUTH-01.protected-routes-ux | any | redirect, no private flash | — | browser | NOT_RUN (browser owned by W11-WEB) |
| AUTH-02.create-org | newcomer | `POST /organizations` | policy-driven | `creation-policy {self_serve_allowed:false}`; valid-shape attempts 403 `church_application_required`; invalid slug / short slug / bad timezone / empty name 422 first | NOT_APPLICABLE (self-serve creation disabled; the church-application path belongs to the admin surface) |
| AUTH-02.forbidden-mutation | mema, scheda, ownerb, anon + raw | `PATCH /organizations/:id`; raw PATCH `organizations` | 403/401; raw 0 rows; platform columns not client-writable | 403 / 403 / 403 / 401; raw mema 200 `[]`; raw owner PATCH of `storage_quota_bytes` 400 `PGRST204` (column not exposed). Org name unchanged | PASS |
| AUTH-03.org-context | ownera, mema (temporarily in both orgs) | `X-Organization-Id` missing / invalid / foreign / nonexistent / query-param override / multi-org without header | no ambiguity, no disclosure | single-org 200; invalid 400; foreign **and** nonexistent both 403 `forbidden` (no existence oracle); header wins over `?organization_id=`; multi-org without header 400; switching A↔B returns disjoint data (255 vs 1 plans) | PASS |
| AUTH-03.revoked-membership | mema | membership removed while the JWT is still valid | immediate loss of access | API 403; raw PostgREST drops org B at once (`b61d` only). (Suspension cannot be set directly — "only when a church is disabled" guard.) | PASS |
| AUTH-04 | every role | dashboard totals, sidebar, breadcrumbs, search, deep links | — | browser/native | NOT_RUN (browser owned by W11-WEB) |
| PROFILE-01.own | mema | `PATCH /me`; raw `PATCH profiles` (return=minimal) | own name/phone only | API 200; raw own `full_name`/`phone` 204 applied; raw own `email`/`id` 403 42501; empty/too-long/bad avatar 422; unknown keys (`email`, `id`, `is_platform_admin`) dropped, answered 404 (empty update) | PASS |
| PROFILE-01.other | mema, ownerb, ownera (same org), anon | raw `PATCH profiles?id=<other>` | no effect | 204/401, 0 rows applied; other users' names unchanged; contact columns not selectable (403) | PASS |
| PROFILE-01.avatar upload/crop/appearance | — | browser | — | NOT_RUN (browser owned by W11-WEB) |

### API-01 (external API credentials)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| API-01.create-once | ownera | `POST /integrations/credentials` | `sck_` secret returned once | 201; list never re-exposes it | PASS |
| API-01.who-may-create | mema, scheda, ownerb(+A), anon | same | admins only | 403 / 403 / 403 / 401; raw `api_credentials` 403/401 for everyone | PASS |
| API-01.scopes | A key | `/api/external/v1/plans`, `/songs`, `/organization`, `/service-types` | scope enforced | plans (plans.read) 200; songs without scope 403 `insufficient_scope`; with both scopes 200 | PASS |
| API-01.org-ceiling | A key vs B key | forged plan id of the other tenant | 404; lists contain only own org | 404 both ways; B key lists only B | PASS |
| API-01.auth-surface | any | no key, malformed key, Supabase JWT on external, API key on first-party | all 401 | 401 `invalid_api_key` x3; first-party with a key 401 | PASS |
| API-01.read-only | A key | POST/PUT/PATCH/DELETE `/plans` | unavailable | 404 x4 | PASS |
| API-01.bounds | A key | `page=100001`, `per_page=1000`, missing `from/to` | 422 | 422 x3 | PASS |
| API-01.rate-limit | key with 3/min | 6 calls | 429 after the limit, `Retry-After` | 422(no range)x3 counted, then 429 x3 with `RateLimit-*` headers | PASS |
| API-01.lifecycle | ownera, ownerb | revoke; expiry (2 s); already-expired create; foreign revoke; issuer demoted from admin | inactive / refused | revoked 401 `api_key_inactive`; expired 401; create expired 400; ownerb revoke 404; key from a demoted admin 401, valid again once the role was restored | PASS |
| API-01.web/mobile UI | — | — | — | browser | NOT_RUN (browser owned by W11-WEB) |

### HOOK-01 and the webhook backlog (W10-SEC NOT_RUN: DNS rebinding, live test-send)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| HOOK-01.register-guard | ownera | `POST /integrations/webhooks` on :4300 (private disabled) | refuse private/reserved/ill-formed | 422 `webhook_destination_blocked` for `localhost`, `127.0.0.1`, `[::1]`, `169.254.169.254`, `[::ffff:127.0.0.1]`, `2130706433`, `0x7f.1`, `10.0.0.1`, and `localtest.me` (a public name that resolves to 127.0.0.1); `http://` and credentials/`ftp:` → `webhook_invalid_url`/422 | PASS |
| HOOK-01.dns-rebinding | harness on the real `resolveDestination` + `postToDestination` | resolver answers public at registration, private at send; mixed public+private; private-first; IPv4-mapped IPv6; metadata, CGNAT, ULA, link-local, NAT64; empty answer; resolver error | every private/mixed answer blocked; one resolution then pinned connect | first (public) answer allowed, **second (flipped to 127.0.0.1) `destination_blocked`**; all 9 hostile answer shapes `destination_blocked`; empty/error `dns_failed`; a request to an unresolvable hostname pinned to `127.0.0.1` connected (no second lookup) and one pinned to `127.0.0.2` while `localhost`→127.0.0.1 had a listener did **not** reach it. **Limit:** a real flip needs a controllable DNS server, which this machine cannot host without editing resolver config; the live path was therefore exercised in-process, plus the live guard on :4300 | PASS |
| HOOK-01.register-authz | mema, ownerb(+A), anon; raw `webhook_endpoints` | register / test / revoke / enable | admins only; other tenant 404 | 403 / 403 / 401; ownerb on A's endpoint 404 (or 403 with A header); raw table 403/401 for everyone incl. owner (no direct grant); secret `whsec_…` shown once and absent from list | PASS |
| HOOK-01.live-test-send | ownera, worker :4650 | `POST …/webhooks/:id/test` → worker → local receiver :4651 | one signed POST, minimal payload | 202; delivered once; `webhook-id`, `webhook-timestamp` (within 300 s), `webhook-signature v1,…` **verifies with the one-time secret**; tampered body and shifted timestamp do not verify; body `{id,type:"webhook.test",api_version,created_at,organization_id,data:{endpoint_id}}`, no names/titles/emails/tokens | PASS |
| HOOK-01.retry-backoff-dead-letter | worker | receiver answering 500 | exponential backoff, then dead letter | attempts 1→8 with next attempt in 5 s, 307 s, 1,655 s, 6,830 s, 17,499 s, 34,457 s, 53,196 s, then `failed` (`http_500`), 8 attempt rows; manual retry by owner 200 → re-delivered `succeeded`; ownerb retry 404 | PASS |
| HOOK-01.redirect | worker | receiver answers 302 to a private URL | not followed | `failed: redirect_not_followed`; the redirect target never received a request | PASS |
| HOOK-01.concurrent-workers | 3 simultaneous worker runs | 18 queued events | each delivered exactly once | runs claimed 0 / 14 / 4; receiver saw **18 hits, 18 distinct `webhook-id`s**; all 18 `succeeded` | PASS |
| HOOK-01.revoke | ownera | revoke then test-send / worker | refused / nothing sent | revoke 200; test-send 409 "Enable the endpoint before…"; no further hits; re-enabling a revoked endpoint on :4300 re-runs the destination guard (422) | PASS |
| HOOK-01.duplicate-event-id | — | replayed `webhook-id` | receivers dedupe on it | each event carries a stable `evt_<uuid>`; retries reuse it | PASS |

### Super-admin 2FA (W10-SEC NOT_RUN)

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| 2FA.aal1-blocked | `sa` as platform admin, `aal1` | `/admin/overview`, `/organizations`, `/users`, `/admins`, POST `/organizations` | 403 `mfa_required`; `/admin/session` still answers | 403 `mfa_required` x5; `/admin/session` 200 `{aal:aal1, mfa_required:true}` | PASS |
| 2FA.non-admins | mema, ownera (org owner), ownerb, anon | `/admin/*` | 403 `not_platform_admin` / 401 | as expected; also for a non-admin who completed TOTP (aal2) | PASS |
| 2FA.enrol/verify | `sa` | GoTrue TOTP enrol, challenge, verify | wrong code refused; right code → aal2 | wrong 422 `mfa_verification_failed`; correct → `aal2`; `/admin/overview` 200, `/organizations` 200; refreshed session stays `aal2`; a new password login is `aal1` and blocked again | PASS |
| 2FA.second-factor-takeover | `sa` aal1 | enrol another factor / unenrol while one is verified | refused | 403 `insufficient_aal` ("AAL2 required to enroll"/"unenroll") | PASS |
| 2FA.forged | any | `aal` claim edited to `aal2` (bad signature), `alg=none` | rejected | 401, 401 | PASS |
| 2FA.replay | `sa` | re-verify a used challenge | refused | 422 (`mfa_ip_address_mismatch` from GoTrue) | PASS |
| 2FA.admin UI (TwoFactorPage QR, recovery) | — | browser | — | NOT_RUN (browser owned by W11-WEB) |

### PERF-01 (at volume, org A only)

Dataset: 255 plans, 923 songs, 540 people, ~2,250 plan items (one plan with 1,500), 154 assignments, 11 members. 25 sequential requests per row, one client, local Supabase, dev API :4300. Rows I added: ~1,500 (< 3,000).

| Surface | Rows / bytes | p50 ms | p95 ms | Max ms | Status |
|---|---|---|---|---|---|
| API `GET /plans?page=1` (owner / member) | 50 of 255 / 34 KB | 11 / 11 | 14 / 13 | 27 / 18 | PASS |
| API `GET /plans/:id` (1,500 items) | 589 KB | 30 / 27 | 36 / 33 | 37 / 34 | PASS |
| API `GET /songs?page=1` / `?search=a` | 50 of 922 / 31 KB | 13 / 12 | 17 / 14 | 38 / 17 | PASS |
| API `GET /people` / `?search=a` (owner) | 540 / 161 KB | 16 / 19 | 19 / 26 | 20 / 28 | PASS |
| API `GET /people` (member) | 540 / 160 KB | 24 | 28 | 29 | PASS |
| API `GET /notifications`, `GET /teams` | 2 KB / 14 KB | 7 / 7 | 9 / 8 | 11 / 9 | PASS |
| API `GET /reports/staffing`, `/song-usage` (owner) | 1 KB | 9 / 8 | 10 / 11 | 11 / 16 | PASS |
| Raw `plan_items` for 1,500-item plan (RLS) | 1,000 rows (PostgREST max-rows) | 6 | 7 | — | PASS (note below) |
| Raw `plans` (255), `songs` (922), `people_directory` (540), `notifications` | 255 / 922 / 540 / 3 | 1 / 2 / 4 / 1 | 2 / 2 / 4 / 1 | — | PASS |

No unbounded request, duplicate page or silent truncation observed through the API. Note: raw PostgREST caps a response at 1,000 rows without any signal (`plan_items` for the 1,500-item plan returned 1,000); the web/mobile clients use API paging, so this is only a hazard for direct PostgREST consumers. No baseline from before the rewrite was captured, so no before/after speed-up claim is made; the rewrite introduced no regression visible at this size.

### Delivery worker / report export

| Case ID | Actor | Surface | Expected | Actual | Status |
|---|---|---|---|---|---|
| WORKER.auth | anon | `GET/POST /internal/deliveries/run` with no header, wrong secret, `Basic`; `PUT` | 401 / 404 | 401 `Worker secret required` x3, `PUT` 404 | PASS |
| WORKER.export-bom | worker | 5 tracked exports | UTF-8 BOM | 5/5 start `EF BB BF` (staffing 827 B, participation 1,212 B, song_usage 510 B, run_times 637 B, schedule 576 B) | PASS |
| WORKER.export-authz | ownerb, mema | `POST /reports/exports/:id/download` | 404 | 404 for all 5 and for the other member | PASS |

## Defects

### W11-SEC-D1 (P1) A `plans.edit` holder can set `current_revision`, rename and archive plan templates directly through PostgREST — confirms W11-TPL-D2

- **Not introduced by the RLS rewrite; left open by it.** `plan_templates` was not touched by `20261202000000`. The policy and the column grant date from F10: `supabase/migrations/20261027000000_f10_plan_templates.sql:175-182` — `plan_templates_update` (checks only `plan_template_access(…, write=true)` = `plans.edit`) plus `grant update (name, description, current_revision, archived_at, updated_by) on public.plan_templates to authenticated`. Same-tenant only: `mema` (no capability), `ownerb` (other tenant) and `anon` are refused (0 rows / 401), and INSERT is 403 for everyone.
- Repro (caller JWT of `scheda`, a scheduler with org-wide `plans.edit`, template created by ownera via the API, rev 1):
  `PATCH /rest/v1/plan_templates?id=eq.<id>` `{"current_revision":99,"name":"RENAMED-BY-RAW"}` → **200**, both stored.
  `PATCH …` `{"archived_at":"<now>"}` → 200; then `PATCH … {"name":"RENAMED-WHILE-ARCHIVED"}` → **200**.
- Expected: revision changes only through `save_plan_template_revision` (with `expected_revision`), name/description edits refused while archived (the API answers `400 "Restore this template before editing it"` and `422` without `expected_revision`), archive only through the archive RPC.
- Actual: all three succeed, so the optimistic-concurrency check and the archived rule are bypassed; `current_revision=99` with no revision row also makes apply report "Revision N is not the latest" until fixed by hand. Rated P1 (authorization/integrity bypass within one tenant, no cross-tenant exposure, no data disclosure); not a P0.
- Suggested fix: drop `current_revision`, `archived_at`, `updated_by` from the column grant (and `name`/`description` unless the policy also requires `archived_at is null`), and route every change through the existing SECURITY DEFINER functions. Fixture: template `0484e93e-8b6f-4d77-a518-32ab1551d02d` in org A (restored to rev 1, unarchived, name "W11 tpl").

### W11-SEC-D2 (P2) `npm audit --omit=dev` reports 19 advisories (was 13 in W10-SEC-D5)

- Totals: 1 low, 5 moderate, **11 high, 2 critical**. Direct dependencies: `zod` (<4.6.6, high — memory exhaustion on oversized constrained collections; the API validates untrusted bodies with zod 3.25.76, so this is reachable), `@vercel/functions`, `expo`, `expo-router`, `react-router-dom`. Transitive highlights: `cross-spawn` and `shell-quote` (critical, command injection — build/Metro tooling), `dompurify` (high DOM XSS in an `IN_PLACE` sanitize hook; pulled by `jspdf` 4.2.1, which the web uses for PDF export), `ws`, `react-router` (SSR DoS), `decode-uri-component`, `source-map-js`, `query-string`, `terser`, `minimatch`, `node-forge`.
- Expected: zero high/critical in production dependencies, or documented acceptance. Own dependency task (as in W10).

### W11-SEC-D3 (P3) An admin can store a `people.manage` grant for themselves; it is ignored today

- Repro: `PUT /access/organization` as `admina` with `{"grants":[{"user_id":"<self>","capability":"people.manage"}]}` → **200**, row stored in `access_grants`; effective access is still empty and People GET/PATCH stay 403. Expected 400/403 for a capability an admin cannot confer, so a later relaxation of the owner-only People rule cannot silently activate stale self-grants. Suspected: `replaceScopeAccess` in `backend/src/services/access.ts` / the `replace_scope_grants` function does not reject owner-only capabilities from non-owners.

### Carried over (unchanged, deferred P2 in W10; no new ID)

- W10-CD-D10 concurrent same-key `POST /replacement-requests` 201/409/409 (`20261023000000_f07_signups_replacements.sql:546-552`) — reproduced 10/10.
- W10-FGH-D10 concurrent `DELETE /plans/:id/positions/:pid` 204/204 (`20261018000100_f02_guest_staffing.sql:126`, `backend/src/routes/plans.ts:395`) — reproduced 14/15.

### Observations (not defects)

- `/people?page=100001` returns 200 (that list is not paged by `page`).
- `PATCH /me` with only unknown keys answers 404 "Profile not found" (empty update) instead of 422.
- `authenticated` holds EXECUTE on `private.capability_for` / `private.effective_access_rows` with a caller-chosen `p_user`; the `private` schema is not exposed by PostgREST (406 `PGRST106`), so only direct SQL could reach them.
- Raw PostgREST response cap of 1,000 rows is silent (see PERF-01).
- Webhook endpoints left by the interrupted run (`rebind.qa.test:4656`, `127.0.0.1:4657/*`) are in org A; the two still-enabled ones were revoked by me.

## Not run / blocked

- Browser-only (browser owned by W11-WEB): hostile ChordPro/chart rendering and the accept-invite screen (token in URL, two sessions), public plan/set-list/feeds in a page, email/PDF rendering of hostile strings, AUTH-04 dashboard/sidebar/deep-link behaviour, AUTH-01 redirect/flash checks, PROFILE-01 avatar upload/crop/appearance, API-01/HOOK-01/2FA admin screens (TwoFactorPage QR flow, credential reveal-once dialog, webhook registration form).
- ACL-02 (legacy→scoped, folder inheritance, nested move preview/cycle, stale revision, archive/reorder), ACL-04 revoke-while-open, ACL-05 calendar/feed/count/search/report/notification/file/deep-link surfaces — not reached in this resumed run.
- SEC-02 Vercel headers live (no deployment locally).
- True DNS rebinding with a live flipping DNS server — exercised in-process on the real guard code instead (see HOOK-01.dns-rebinding); needs a controllable resolver to do end to end.
- Storage: real 25 MB upload and the 60 s timeout (done in W10) were not repeated.
- Pre-migration performance baseline (no "before" capture exists).

## Fixtures left in place

- Orgs `qa-20261204-sec-a` / `-sec-b` and their users (passwords reset to a scratchpad-only value). New this run: users `w11race<ts>@example.test` (member of A, accepted via the race test), an unconfirmed signup `unconf<ts>.qa20261204.sec@example.test`, accepted-invitation people `Race new-account` / `Race existing-confirmed-login` (several; unlinked again for the existing login).
- Victim rows `aaaaaaaa-0000-4000-8000-0000000000NN` (plan items/times/needs, person, songs, arrangement, position, songbook, tag rows, scheduling preference, service-type team, note team), second service type "Other a (W11 scope probe)" and its plan, `W11 PERF big plan` with 1,500 items, hostile-title song, plan template `0484e93e…`, 10 mema assignments set to `declined` with replacement requests, several finalized/failed attachment versions and file links/documents on plan `ac3a1282…`, 5 report exports, revoked webhook endpoints and API credentials (secrets not recorded). Access grants at org / team Band a / service type "Other a" scope were reset to empty by my tests (the scoped service-type grant for `scopeda` on "Sunday a" was left untouched).
- `private.platform_admins` (the `sa` row) and all test MFA factors were deleted at the end. `outsider` has no membership again.
- Scripts and raw evidence (passwords redacted): `evidence/security/` (matrix.json, m3.json, sel.json, diff2.sql, vis.sql, export-staffing.csv, api4650-log-sample.txt, scripts/).
