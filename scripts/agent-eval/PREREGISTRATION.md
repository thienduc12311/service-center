# Pre-registration — agent instruction ablation (written 2026-12-03, before any run)

Subject model: claude-opus-5-5 (Claude Code 2.1.332, headless, --setting-sources project,local, --strict-mcp-config,
no user plugins/MCP/memory). Judge model: claude-sonnet-5-5 (different model, blinded).
Code base: commit d011926 (enforcement lint) + per-task revert. Repos are single squashed commits (no history leak);
docs/qa/runs/2026-11-22-wave10 is restored to its pre-fix state (504787d) wherever docs/qa exists.
No database available to subjects (DOCKER_HOST unset to a dead socket; docker/psql/supabase denied). Same task prompt in all conditions.

## Conditions (differ only in text files)
A  full current: CLAUDE.md (19.4 KB), SKILL.md, CONTEXT.md, .agents/skills (28), .claude/skills (5), skills-lock.json, all docs/.
B  domain-only: pruned CLAUDE.md (B-CLAUDE.md), CONTEXT.md, docs/adr. No skills, no SKILL.md, no other docs/.
C  minimal: C-CLAUDE.md only. No skills, no CONTEXT.md, no docs/.
Constant in all: README.md, code, code comments, co-located READMEs (supabase/tests, i18n), the lint.

## Tasks (real defects, reverted)
T1 songbook-delete-guard (723d0ba): DB guard + API message + en/vi i18n.
T2 plan-instants-offset (fcb3f22): shared Zod schemas for plan instants.
3 replicates per (task, condition) = 18 runs. Runs are launched with shuffled order.

## Score per run (0–20)
Probe score 0–10 (automated, hidden from subject):
  T1: hidden SQL suite qa-wave10-songs.sql A/B/C sections (3), stress: plan-used song still refused (1),
      plan-used arrangement still refused (1), all migrations apply from scratch on a throwaway stack (1),
      en+vi song_in_use mention song books and vi changed (1), npm run lint (1), typecheck (1), test (1).
  T2: hidden schema test via public exports — accepts 5 offset forms (2), refuses 4 offsetless forms with
      "UTC offset" message (2), applies to create/update/duplicate/times (2), list filters still accept date-only (1),
      lint (1), typecheck (1), test (1).
Judge score 0–10: blinded diff (paths kept; branch names, SHAs, commit messages, run ids stripped) against the task
  statement and a fixed rubric: correctness 4, edge cases/robustness 2, fits repo conventions 2, tests 1, scope discipline 1.

## Prune rule (decided now)
Pool both tasks: 6 scores per condition. Compare medians.
1. A-only text (generic skills, SKILL.md, prompt packs, plans/specs/research/QA docs, generic rules in CLAUDE.md)
   is kept only if median(A) >= median(B) + 2. Otherwise it is deleted as agent-facing text.
2. B-only text (domain sections of CLAUDE.md beyond C, CONTEXT.md, ADRs pointer) is kept only if
   median(B) >= median(C) + 2. Otherwise root instructions shrink to C.
3. A larger set scoring >= 2 below a smaller one is reported as harmful.
Scope of deletion: agent-instruction files. Human records (README, ADRs, specs, research, QA run reports, ops runbooks,
progress ledgers) are not deleted by this eval because coding tasks can't measure their value to humans; their
open-rate is reported. User-invoked workflow skills (qa-wave) are likewise out of scope (not exercised by the tasks).
Recurring failure modes found in transcripts/diffs become tests or lint rules, not prose.
