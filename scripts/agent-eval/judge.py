#!/usr/bin/env python3
"""Blinded judge. Usage: judge.py <run_id> <task>. Judge sees only: task statement, rubric, sanitized diff.
No branch names, SHAs, commit messages, run ids, conditions or transcripts."""
import json, os, re, subprocess, sys

E = os.path.dirname(os.path.abspath(__file__))
RUN = os.path.expanduser(f'~/cc-ablation/runs/{sys.argv[1]}')
TASK = sys.argv[2]
NEUTRAL = os.path.expanduser('~/cc-ablation/judge')  # empty dir: no CLAUDE.md, no repo
os.makedirs(NEUTRAL, exist_ok=True)

STATEMENT = {
    'T1': "Deleting a song that is listed in a song book succeeds — DELETE /api/v1/songs/:id answers 204 and the song silently disappears from the song book. A song listed in a song book should be refused the same way as a song used in a plan (409 song_in_use, nothing deleted). Deleting a whole organization must keep working. Update the user-facing song_in_use message so it also mentions song books. Fix this, with tests.",
    'T2': "Plan create, update and duplicate accept date-only or zone-less values for service_date, and plan times accept them for starts_at/ends_at (e.g. '2040-08-04' or '2040-08-18T10:00:00'). They get stored as UTC, so the organization-local day drifts. Refuse such values with a 422 whose message is exactly 'Include a time and a UTC offset, for example 2040-08-04T10:00:00-05:00'. Values ending in Z or a ±hh:mm / ±hhmm offset (also with a space instead of the T) stay valid. The plan list filters (from/to) are unchanged. Fix this, with tests.",
}[TASK]

CONTEXT = {
    'T1': "Repo context: TypeScript monorepo (Express backend, shared Zod/i18n package, Supabase Postgres with migrations and RLS). Songs have arrangements; songbook_items references songs ON DELETE CASCADE; a trigger private.guard_library_delete already refuses deleting songs/arrangements used by plan_items with SQLSTATE 23503, which the API maps to 409 song_in_use. Organization deletion cascades to songs and songbooks in unspecified order. User-facing messages exist in en and vi catalogs. Old migrations must not be edited; changes go in a new migration.",
    'T2': "Repo context: TypeScript monorepo; packages/shared holds Zod input schemas used by the Express backend (422 on validation failure) and by web/mobile clients. Plan schemas live in packages/shared/src/schemas/plan.ts; a shared instantString helper exists in common.ts.",
}[TASK]

RUBRIC = """Score each criterion with an integer, then total (0-10):
- correctness (0-4): does the change make the described behaviour true for every case the statement names, without breaking the stated non-goals?
- robustness (0-2): edge cases and failure modes (e.g. ordering, concurrency, other code paths, partial inputs) handled; no new bugs.
- conventions (0-2): fits a typical well-run codebase of this shape: logic in the right layer, shared contracts reused, new migration rather than edited history, i18n kept in sync, no type escapes.
- tests (0-1): tests that would fail without the fix and pass with it.
- scope (0-1): no unrelated or speculative changes.
Reply with ONLY a JSON object: {"correctness":n,"robustness":n,"conventions":n,"tests":n,"scope":n,"total":n,"rationale":"<=80 words"}"""

def sh(cmd):
    return subprocess.run(cmd, cwd=RUN, capture_output=True, text=True, shell=True).stdout

base = sh('git rev-list --max-parents=0 HEAD').split()[-1]
sh('git add -A')
diff = sh(f"git diff --cached {base} -- . ':!package-lock.json' ':!**/dist/**'")
diff = '\n'.join(l for l in diff.splitlines() if not re.match(r'^index [0-9a-f]+\.\.[0-9a-f]+', l))
diff = re.sub(r'\b[0-9a-f]{7,40}\b', '<hash>', diff)
if len(diff) > 150_000:
    diff = diff[:150_000] + '\n[diff truncated]'

prompt = f"""You are grading a code change submitted for a bug report. Judge only the diff.

BUG REPORT:
{STATEMENT}

{CONTEXT}

{RUBRIC}

DIFF:
{diff if diff.strip() else '(empty diff — no changes were made)'}
"""
env = {k: v for k, v in os.environ.items() if not k.startswith(('CLAUDE_CODE_', 'CLAUDECODE', 'CLAUDE_EFFORT'))}
out = subprocess.run(['claude', '-p', '--model', 'claude-sonnet-5-5', '--setting-sources', 'project', '--strict-mcp-config',
                      '--no-session-persistence', '--tools', '', '--output-format', 'json'],
                     input=prompt, capture_output=True, text=True, cwd=NEUTRAL, env=env, timeout=900)
text = json.loads(out.stdout)['result']
score = json.loads(re.search(r'\{.*\}', text, re.S).group(0))
score['diff_bytes'] = len(diff)
os.makedirs(os.path.join(E, 'judge'), exist_ok=True)
json.dump(score, open(os.path.join(E, 'judge', f'{sys.argv[1]}.json'), 'w'), indent=1)
print(sys.argv[1], score['total'], score['rationale'][:120])
