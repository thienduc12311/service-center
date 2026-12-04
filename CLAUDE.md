# CLAUDE.md

npm workspace: `packages/shared`, `backend`, `frontend`, `admin`, `mobile`, `supabase`.

```bash
npm install && cp backend/.env.example backend/.env
npm run check   # lint + typecheck + test + i18n:check — must pass before handoff
```

## Branch names

`thienduc12311/<type>-<slug>` — e.g. `thienduc12311/fix-footer-and-team-cards`, `thienduc12311/feature-frontend-ui-overhaul`.

- `<type>`: `feature`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`, `qa`.
- `<slug>`: 2–5 lowercase kebab-case words naming the change. It must not end on a filler word (`and`, `of`, `to`, `the`, `for`, `with`).
- Orca creates worktree branches with a placeholder codename (`thienduc12311/chimaera`). It may auto-rename the branch from a truncated prompt (`fix-pinned-bottom-and`). Before the **first** push, run `git branch --show-current`. If the name doesn't follow this rule, run `git branch -m <correct-name>` and only then push.
- After a branch is pushed, never rename it on GitHub. Renaming the head branch closes its open PR.
