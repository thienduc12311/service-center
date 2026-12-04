# Wave 11 baseline (coordinator)

- Frozen commit: `dbadd28` (= `origin/main`), branch `feature/qa-wave11`.
- Scope: the 93 commits since wave 10's frozen commit `f79aa50` — order tab, media items,
  item details/time limits, templates, service-type copy/archive, flexible recurrence
  generation, chart codes, the song book attachment picker and its two label/cover fixes,
  and the perf/RLS rewrite — plus the wave 10 "Not covered" backlog.
- Environment: shared local Supabase `service-center` (54321–54327), **141/141 migrations applied**
  (latest `20261202000000`, no reset — waves 1–10 fixtures still present). API **:4300**,
  Vite web **:5190**, both started from this worktree with simulated email/push
  (`RESEND_API_KEY`/`EXPO_ACCESS_TOKEN` empty). Unlike wave 10, `CRON_SECRET` and
  `INTEGRATION_SECRET_KEY` **are** set on the shared API. `WEBHOOK_ALLOW_PRIVATE_DESTINATIONS=false`.
  Node 26.13.1 / npm 11.20.0.
- `npm run check` at `dbadd28`: **PASS** — lint clean, typecheck clean,
  **2,368 tests passed / 0 failed** (863 shared / 691 backend / 274 frontend / 468 admin / 72 mobile),
  `i18n:check` OK (17 namespaces; en 5,613 strings, vi 5,362).

| Package | Agent | Owns | Ports |
|---|---|---|---|
| W11-ORDER — order, media items, item details/time limits, plan copy | Sonnet | API + DB | 4610–4619 |
| W11-TPL — templates, service types, flexible recurrence generation | Sonnet | API + DB | 4620–4629 |
| W11-SBK — song book web: picker, page labels, cover date, chart codes | Sonnet | own headless Playwright profile | 4630–4639 |
| W11-NAT — iOS: song book label/cover retest, media, mobile perf | Sonnet | **iOS simulator**, Metro :8092 | 4640–4649 |
| W11-SEC — perf/RLS rewrite, tenant isolation, wave 10 security backlog | Sonnet | **delivery worker** | 4650–4659 |
| W11-WEB — browser sweep of the new screens + wave 10 web backlog | Sonnet | **built-in Orca browser** | 4660–4669 |

Namespaces: orgs `qa-20261204-{order,tpl,sbk,nat,sec,web}-*`, users `*.qa20261204.<pkg>@example.test`.
Credentials only in each agent's scratchpad under `/private/tmp/claude-501/s/482665774745/scratchpad/w11/`.
