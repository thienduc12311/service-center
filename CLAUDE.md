# CLAUDE.md

npm workspace: `packages/shared`, `backend`, `frontend`, `admin`, `mobile`, `supabase`.

```bash
npm install && cp backend/.env.example backend/.env
npm run check   # lint + typecheck + test + i18n:check — must pass before handoff
```

## Branch names

CI (`.github/workflows/ci.yml`) rejects any PR whose branch doesn't match `^(feature|fix|chore|docs|refactor|test|perf|codex)/[a-z0-9._/-]+$`.

- Use `<type>/<kebab-name>`, e.g. `fix/footer-and-team-cards` or `feature/song-book-attachment-picker`. Don't add a username prefix (`thienduc12311/...` fails).
- Make `<kebab-name>` 2–5 words naming the change. It must not end on a filler word (`and`, `of`, `to`).
- Orca names worktree branches itself (`thienduc12311/chimaera`, and later an auto-rename from a truncated prompt). Before the **first** push, run `git branch --show-current`. If the name doesn't match, run `git branch -m <type>/<name>` and then push.
- Never rename a pushed branch on GitHub, because that closes its open PR. Push the right name as a new branch instead, open the PR from it, and close the old PR.
