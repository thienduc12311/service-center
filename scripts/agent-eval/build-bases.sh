#!/bin/bash
# Builds T1-base.tar / T2-base.tar: the enforcement commit with each task's fix reverted and
# wave-10 QA docs restored to their pre-fix state (they describe the fix otherwise).
set -euo pipefail
E=$(cd "$(dirname "$0")" && pwd); SRC=$(git -C "$E" rev-parse --show-toplevel); B=$E/build
BASE=${BASE:-d011926}
git -C "$SRC" worktree add -q --detach "$B" "$BASE"; cd "$B"
git rm -q supabase/migrations/20261201000130_songbook_song_delete_guard.sql supabase/tests/qa-wave10-songs.sql
git show 723d0ba -- backend/src/routes/songs.ts packages/shared/src/i18n/locales/en/errors.json packages/shared/src/i18n/locales/vi/errors.json | git apply -R --index
rm -rf docs/qa/runs/2026-11-22-wave10 && git checkout 504787d -- docs/qa/runs/2026-11-22-wave10
git -c user.name=x -c user.email=x@x commit -qm t1 && git archive --format=tar HEAD > "$E/T1-base.tar"
git reset -q --hard "$BASE" && git revert --no-commit fcb3f22
rm -rf docs/qa/runs/2026-11-22-wave10 && git checkout 504787d -- docs/qa/runs/2026-11-22-wave10
git -c user.name=x -c user.email=x@x commit -qm t2 && git archive --format=tar HEAD > "$E/T2-base.tar"
cd "$SRC" && git worktree remove --force "$B"
