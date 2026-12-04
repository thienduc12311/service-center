# QA wave 11 — summary (2026-12-04)

Plan: [admin and mobile test plan](../../../plans/admin-mobile-test-plan.md). Commit `dbadd28` (= `origin/main`) on `feature/qa-wave11`.

Scope: the **93 commits since wave 10's frozen commit `f79aa50`** — the plan Order tab (drag-and-drop, quick add, clear order, optimistic reorder), media items, item details / time limits / carried song notes, template authoring and duplication, service-type copy / archive / restore, flexible recurrence plan generation, chart codes, the song book attachment picker and its two label/cover fixes, and the **perf/RLS/index rewrite** — plus the wave 10 "Not covered" backlog.

Environment: shared local Supabase `service-center`, **141/141 migrations applied** (latest `20261202000000`, **no reset**; waves 1–10 fixtures still present). API **:4300** and Vite web **:5190** from this worktree, simulated email/push (`RESEND_API_KEY`/`EXPO_ACCESS_TOKEN` empty). Unlike wave 10, `CRON_SECRET` and `INTEGRATION_SECRET_KEY` **were** set on the shared API, so agents needed private instances only for localhost webhook receivers. Node 26.13.1 / npm 11.20.0. iOS: Expo Go on a simulator, agent-owned Metro :8092. No Android, no physical device.

Six Sonnet agents ran via `/qa-wave`, each in its own namespace (`qa-20261204-{order,tpl,sbk,nat,sec,web}-*`, users `*.qa20261204.<pkg>@example.test`) and port range (4610–4669, 8092). Only W11-WEB drove the built-in browser, only W11-SBK ran a Playwright profile, only W11-NAT used the simulator, only W11-SEC ran the delivery worker (21 runs, 1 on :4300 and 20 on its own :4650; every run claimed 0 email deliveries and processed no other tenant's queue).

**Three packages (W11-NAT, W11-WEB, W11-SEC) were killed mid-run by an expired API session** — an infrastructure failure, not a finding. Their fixtures and evidence survived and they were relaunched to finish; W11-SEC re-ran its work from scratch, W11-NAT leaned on the first run's 51 screenshots and left three cases un-run (noted below).

| Package | Report | PASS | FAIL | Other |
|---|---|---|---|---|
| W11-ORDER — order, media items, item details/time limits, plan copy | [order.md](order.md) | 425 | 10 | 1 N/A, 11 NOT_RUN groups |
| W11-TPL — templates, service types, flexible recurrence generation | [templates.md](templates.md) | 300 | 9 | 1 N/A, NOT_RUN listed in report |
| W11-SBK — song book web: picker, labels, cover date, chart codes | [songbook.md](songbook.md) | 38 | 2 | 5 NOT_RUN, 1 N/A |
| W11-NAT — iOS: song book retest, media, mobile perf | [native.md](native.md) | 25 | 3 | 2 BLOCKED, 3 NOT_RUN, 1 N/A |
| W11-WEB — browser sweep of the new screens + wave 10 web backlog | [web.md](web.md) | 35 | 6 | 6 NOT_RUN, 1 N/A |
| W11-SEC — perf/RLS rewrite, tenant isolation, wave 10 security backlog | [security.md](security.md) | 125 | 3 | 11 NOT_RUN, 1 N/A |
| **Total** | | **948** | **33** | |

Suites at `dbadd28` (coordinator): `npm run check` **passes** — lint clean, typecheck clean, **2,368 tests passed / 0 failed** (863 shared / 691 backend / 274 frontend / 468 admin / 72 mobile), `i18n:check` OK (17 namespaces; en 5,613 strings, vi 5,362).

## P0 status

**No P0.** No cross-tenant read or write, private/prepared exposure, unauthorized write, lost write or overfill anywhere in the wave.

The headline result is that **the `20261202000000` perf/RLS/index rewrite weakened no deny-by-default policy**, proven three ways by W11-SEC:
- all 17 split write policies keep their old predicates textually;
- differential tests found **0 differences** across 872 `capability_for` tuples, 23 `effective_access_rows` groups and 1,891 assignment rows over 80 users;
- a raw-PostgREST matrix of 21 objects × 9 callers using each caller's own JWT produced no denied-caller write and no cross-tenant read.

W11-ORDER and W11-TPL independently confirmed tenant and role denial across order, time, plan, template, generation, calendar and combined-schedule surfaces, through the API and through PostgREST/RPC.

## The two fixes in the newest commits — verdict

`3c1c650` and `dbadd28` both do what they claim, and `dbadd28` introduced one cross-platform regression.

| Claim | Web (W11-SBK) | iOS (W11-NAT) |
|---|---|---|
| Label strip no longer hides page content | PASS — navy and yellow bands with text in the top 12 pt show through | PASS — content shows through |
| Long song title no longer swallows the file title | PASS — a 148-char title is cut to 40, file title visible | PASS |
| Cover dated in the organization's zone | PASS | PASS (cover Dec 11 org zone) |
| **Label still readable** | **FAIL** — W11-SBK-D3 | **FAIL** — W11-NAT-D1 |

The fix draws the label with `BlendMode.Multiply` (`frontend/src/lib/chart-export/song-book.ts:183`, `mobile/src/lib/song-book-pdf.ts:183`). That is what lets content through, but it also makes grey label text nearly invisible over a dark page area. **One regression, two files** — a semi-opaque strip or pdf-lib text drawing would satisfy both properties.

## Fix now — P1

| ID | Summary | Decision |
|---|---|---|
| W11-ORDER-D1 | `GET /plans/:id/schedule` times **pre- and post-service items as service items**. `PLAN_SCHEDULE_SELECT` (`backend/src/services/plans.ts:155-163`) omits `service_segment`, and `packages/shared/src/lib/plan-order.ts:46` defaults a missing segment to `'service'`. `publication.ts:72` does select it, so the run sheet and the schedule endpoint disagree. Coordinator confirmed in source | Accept — add the column to the select; test |
| W11-TPL-D6 | `PUT /service-types/:id/teams` **deletes the removed links before inserting the new ones, with no transaction** (`backend/src/routes/service-types.ts:185-203`). An invalid team id fails the insert on the FK, so the caller gets 400 *after* their existing links are gone. Coordinator confirmed in source | Accept — validate first, or do both in one transaction; test |
| W11-SEC-D1 (= W11-TPL-D2) | A `plans.edit` holder can **raw-PATCH `plan_templates` through PostgREST** to set `current_revision`, rename and archive, bypassing the API's revision check and the archived rule. Column grants from F10 (`20261027000000_f10_plan_templates.sql:175-182`) grant `update (name, description, current_revision, archived_at, updated_by)` to `authenticated` while the update policy only checks edit access. Pre-existing; the rewrite did not touch it. Same-tenant only. Coordinator confirmed in source | Accept — same shape as the fixed W10-FGH-D7 calendar-feed grant: revoke the API-owned columns |
| W11-TPL-D4 | `DELETE /service-types/:id` on a type with 75 plans returns **204 and silently detaches them** (`plans_service_type_org_fk` is `ON DELETE SET NULL`); its templates, grants and team links cascade away. No in-use guard (`backend/src/routes/service-types.ts:97`), only `plans.edit` needed. The web app has no Delete control, so only the API can do it. Coordinator confirmed in source | **Product call** — refuse with 409 like the song/songbook guard (`20261201000130`), or keep the detach and make it explicit |

## Fix now — P2

- **Song book (the `dbadd28` regression and its neighbours):** W11-SBK-D3 + W11-NAT-D1 label invisible over a dark band (**one fix, two files**); W11-SBK-D1 + W11-NAT-D2 + W11-WEB-D3 the **plan header and plan list use the browser/device zone while the cover uses the organization zone** (reported independently by three agents; `PlanWorkspaceHeader.tsx:86,98`, `mobile/app/plan/[id].tsx:335,340`); W11-SBK-D2 a failed manifest disables export with no retry; W11-NAT-D3 label still ~5–6 pt; W11-NAT-D4 picker file list stale for 600 s (`mobile/app/plan/song-book/[id].tsx:38`).
- **Order / plans:** W11-ORDER-D2 `POST /items` with `sort_order` creates duplicate positions instead of shifting; W11-ORDER-D3 `key_override` accepts text like `Zz#?` that the chart then 422s; W11-ORDER-D4 `PATCH /plans/:id` with only `service_date` leaves the times on the old day; W11-ORDER-D5 `expected_revision` is ignored on field-only PATCH (title/location/notes are last-write-wins) — `content_revision` only tracks content, so this is a contract question as much as a bug.
- **Templates / service types:** W11-TPL-D5 archived service types are filtered only in the web UI — the API still generates and creates plans under one; W11-TPL-D1 + W11-WEB-D6 the default "(copy)" name collides and fails with a raw 400 / "That record already exists" (same family); W11-TPL-D7 archiving an already archived type overwrites `archived_at`; W11-TPL-D3 generation preview issues a hash with no conflict warning when a roster person is double-booked (= W10-CD-D5, still open; the commit does return 409 and roll back fully).
- **Web:** W11-WEB-D2 confirms **W10R-D1** — no conflict-override reason field on time-edit or reschedule, the refusal repeats the "Scheduling conflicts" block twice, and the reschedule alert does not name the person; W11-WEB-D4 the replacement-candidate list offers people who cannot take the position, and sending fails with a generic error; W11-WEB-D5 at 1024 px the Reports tab strip hides "Actual run times" with no scroll hint; W11-WEB-D1 the Share tab "When" card is still 7 px wider than its column at 1024 px (carried from wave 10 as W2-PLANS-D11's neighbour); W11-WEB-D7 a short password on accept-invitation gives "Invalid request body" and the page states no password rule.
- **Dependencies:** W11-SEC-D2 `npm audit --omit=dev` now reports **19 advisories (2 critical, 11 high)**, up from 13 in wave 10. Own dependency task.

## Retests that passed

- **Wave 10 fix round, all still holding:** pagination caps (422), token redaction in logs, concurrent invitation accepts, upload intents, idempotency keys, calendar-feed token privileges, CSV BOM — and the tracked **export file BOM** that wave 10 could not reach (W10-FGH-D9 now fully closed).
- **Wave 10 backlog now covered:** raw Storage upload to `attachments`, webhook DNS rebinding (in-process against the real guard; a live flipping-DNS server was not possible), live webhook test-send, super-admin 2FA.
- **Stale FAILs from wave 10 now PASS:** SONG-01, SONG-02, CHART-01, GATED-01, TEMPLATE-01, TEMPLATE-02, TIME-02/TEMPLATE-03 (409 `scheduling_conflict` without the override capability), ORDER-03, ORDER-04 (at the API level; ORDER-04 as a whole still fails through W11-ORDER-D1), W10-CD-D2, W10-CD-D4, W10-FGH-D1, W10-FGH-D2, W10-FGH-D3, W10-FGH-D4.
- **Recurrence generation** behaved as specified throughout: weekly, every-N-weeks, monthly by weekday and by day, DST gap and fold, a 52-plan commit in 334 ms, the two-year limit, idempotent retry, clean rollback of an interrupted batch, and the organization's timezone for both proposed and created plans (changing the zone between preview and commit gives 409).
- **Web sweep:** 21 routes at 390/1024/1440 px, light and dark, with no overflow beyond W11-WEB-D1/D5; keyboard drag on the Order tab works (focusable handles with live announcements); a rejected reorder reverts to the server order with a banner; the hostile chart is inert (sandboxed preview iframe, payloads as literal text); unsupported locale falls back to English; Vietnamese copy on the new screens is complete.

## Deferred

- W10-CD-D10 (concurrent same-key replacement request) and W10-FGH-D10 (two concurrent plan-position deletes both 204, row gone, never 500) still reproduce — unchanged from wave 10.
- W11-SEC-D3 (P3): an admin can store a dormant self-grant of owner-only `people.manage` — returns 200, has no effect.
- W11-ORDER-D6/D7/D8 (P3): whitespace-only item details stored instead of cleared; a client-invented time id persisted as the time's id; a raw "database constraint" 400 when changing an item to a song without a song.
- Observation, needs a product answer: **every org member, scoped members included, can read and export draft plans** (non-members get 403). Reported independently by W11-SBK and W11-WEB. The plan only says "access matches current visibility contract", so QA cannot settle it.
- Observation: song `default_key` accepts any text, such as "H" or "Xyz".

## Not covered (next wave)

- **Fix round + retest** of the P1s and the P2 list above.
- W11-NAT did not re-drive: global select/deselect, carried song notes, and the remaining MOB rows; its report leans on the interrupted run's screenshots for much of the rest and marks those rows partial. **MOB-033 widgets and OS-denied push remain BLOCKED** pending a development build.
- W11-WEB NOT_RUN: pointer-drag auto-scroll (the CLI cannot drive the drag sensor), "Monthly on the last Sunday", chart-code visual rendering, a timing measurement for the `4778f4a` load optimization, and 390 px views of the template-editor dialogs and Share tab.
- W11-SEC not reached: ACL-02, the ACL-04 revoke-while-open check, and the calendar/search/report/notification parts of ACL-05; live Vercel headers are not testable here.
- W11-SBK not run: large files, HEIC and encrypted PDFs, crop boxes, DST and east-of-UTC cover dates, CHART-02 reader shift and native PDF. IMPORT-02 is N/A — no AI import path exists.
- **QA-14** physical devices (push, widgets, universal links, background audio, offline cold launch, real SMS), REHEARSE-02, OFFLINE-01/02, SCAN-01, NATIVE-01/02, and Android — still blocked by hardware and a dev build.
- Real email/push providers and webhooks over TLS; Postgres/PostgREST restart scenarios; a Vietnamese speaker's review (I18N-02).

## Environment / process findings

- The session that coordinated this wave lost its API credentials mid-run and took three agents down with it. Fixtures, evidence and the shared servers survived; relaunching with a "this is a resume, here is what the last run left" brief recovered two packages well and one (W11-NAT) only partly. Worth building into the skill: write the report incrementally rather than at the end.
- Setting `CRON_SECRET` and `INTEGRATION_SECRET_KEY` on the shared API removed most of wave 10's need for private API instances.
- The worktree needed `npm install` and fresh `.env` files (`backend`, `frontend`, `mobile`, `admin`); `:4000`/`:5173` belong to other worktrees, hence `:4300`/`:5190`.

## Fixtures left in place

- Orgs `qa-20261204-{order,tpl,sbk,nat,sec,web}-*`, users `*.qa20261204.<pkg>@example.test`; credentials only in agent scratchpads (and lost for the three interrupted packages).
- `qa-20261204-order-*`: 8 users, ~74 plans, 6 media bundles, a team of two.
- `qa-20261204-tpl-*`: ~86 plans; a Sunday service type was destroyed by W11-TPL-D4's own repro and re-created.
- `qa-20261204-web-*`: a login awaiting email confirmation, a declined assignment, a replacement request with a pending offer, a hostile-chart song, a copy of the draft plan.
- `qa-20261204-sec-*`: **possible side effect — org-scope and BANDA team grants were reset to empty during ACL tests and may have wiped grants that existed before.**
- `qa-20261204-nat-a`: native fixture pair; Metro and idb_companion stopped, simulator signed out.
- Wave 7 leftover still to drop before any schema diff: `public.qa_resp_seq`.
