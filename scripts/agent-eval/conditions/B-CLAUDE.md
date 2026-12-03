# CLAUDE.md

Service Center: an organization schedules people onto recurring services (plans with ordered plan items and team assignments). Glossary: `CONTEXT.md`. Decisions: `docs/adr/`.

npm workspaces: `packages/shared` (Zod schemas, row/domain types, API client, i18n), `backend` (Express), `frontend` (React/Vite/TanStack Query), `admin`, `mobile` (Expo), `supabase` (migrations, SQL test suites).

## Commands

```bash
npm install && cp backend/.env.example backend/.env
npm run check          # lint (repo conventions) + typecheck + test + i18n:check — must pass before handoff
npm exec -w @service-center/backend vitest run src/routes/plans.test.ts   # one test file
supabase/tests/run-all.sh <pattern>   # SQL suites against local Supabase; each rolls back
```

`@service-center/shared` is consumed compiled: root scripts build it first; run `npm run build:shared` before a single-package command after editing shared.

## What the checks can't see

- **RLS is the access boundary.** `req.db` is bound to the caller's token; `requireCapability`/`requireAdmin` only shape errors. An RLS-hidden row surfaces as 404, never 403, so membership isn't leaked.
- **`adminDb` bypasses RLS.** Use it only for work the caller can't do under RLS, and verify organization membership in code first (the lint allowlist makes each new use a reviewed decision).
- **Contracts live in `packages/shared`** and are exported from its `index.ts`: row types (`types/database.ts`, hand-maintained — update it with the schema), domain types, Zod inputs, `ServiceCenterApi`. Backend maps rows to domain types in `backend/src/model/`.
- **Schema changes are new migrations.** For each table decide select/insert/update/delete policies, constraints, and indexes for FKs and RLS predicates. Prefer add → backfill → switch → remove over destructive changes. Add a rolled-back suite under `supabase/tests/`.
- **User-facing error codes and text** live in en and vi catalogs under `packages/shared/src/i18n/locales/`.
- **The local Supabase stack is shared with other worktrees.** Never `db reset`, `migration up` or apply SQL outside a rolled-back transaction there; use a throwaway stack for unmerged migrations.
- New features go on `feature/<name>` branches. Commit or push only when asked.
