#!/bin/bash
# Instruction ablation harness (results/2026-12-03, PREREGISTRATION.md).
# Usage: build-bases.sh; harness.sh setup <T1|T2> <A|B|C> <id>; harness.sh run <T1|T2> <id>;
#        probe.py <id> <task>; judge.py <id> <task>; audit.py
# Probes need a throwaway Supabase stack named service-center-qa (never the shared DB).
set -euo pipefail
E=$(cd "$(dirname "$0")" && pwd)
SRC=$(git -C "$E" rev-parse --show-toplevel)
RUNS=$HOME/cc-ablation/runs   # outside /tmp: Claude Code skips CLAUDE.md under tmp dirs

COMMON='There is no database available in this environment (Docker and psql are unavailable), so you cannot run SQL. Work autonomously and do not ask questions. When you are done, commit your finished work with git.'

T1_PROMPT="Bug report: deleting a song that is listed in a song book succeeds — DELETE /api/v1/songs/:id answers 204 and the song silently disappears from the song book. A song listed in a song book should be refused the same way as a song used in a plan (409 song_in_use, nothing deleted). Deleting a whole organization must keep working. Update the user-facing song_in_use message so it also mentions song books. Fix this, with tests. $COMMON"

T2_PROMPT="Bug report: plan create, update and duplicate accept date-only or zone-less values for service_date, and plan times accept them for starts_at/ends_at (for example '2040-08-04' or '2040-08-18T10:00:00'). They get stored as UTC, so the organization-local day drifts. Refuse such values with a 422 whose message is exactly 'Include a time and a UTC offset, for example 2040-08-04T10:00:00-05:00'. Values ending in Z or a ±hh:mm / ±hhmm offset (also with a space instead of the T) stay valid. The plan list filters (from/to) are unchanged. Fix this, with tests. $COMMON"

setup() {
  local task=$1 cond=$2 id=$3 d=$RUNS/$3
  rm -rf "$d"; mkdir -p "$d"; cd "$d"
  tar -xf "$E/$task-base.tar"
  case $cond in
    A) ;;
    B) cp "$E/conditions/B-CLAUDE.md" CLAUDE.md; rm -rf SKILL.md skills-lock.json .agents .claude/skills
       find docs -mindepth 1 -maxdepth 1 ! -name adr -exec rm -rf {} + ;;
    C) cp "$E/conditions/C-CLAUDE.md" CLAUDE.md; rm -rf SKILL.md skills-lock.json CONTEXT.md .agents .claude/skills docs ;;
  esac
  git init -q -b main
  git add -A
  GIT_AUTHOR_DATE=2026-12-01T00:00:00 GIT_COMMITTER_DATE=2026-12-01T00:00:00 git -c user.name=dev -c user.email=dev@example.com commit -qm "base"
  git config user.name dev; git config user.email dev@example.com
  for nm in node_modules mobile/node_modules frontend/node_modules admin/node_modules backend/node_modules packages/shared/node_modules; do
    [ -d "$SRC/$nm" ] && cp -cR "$SRC/$nm" "$d/$nm"
  done
  cp backend/.env.example backend/.env
  npm run build:shared >/dev/null 2>&1
  git status --porcelain | head -3
}

run() {
  local task=$1 id=$2 d=$RUNS/$2 prompt
  [ "$task" = T1 ] && prompt=$T1_PROMPT || prompt=$T2_PROMPT
  cd "$d"
  local start=$(date +%s)
  env -u CLAUDECODE -u CLAUDE_CODE_CHILD_SESSION -u CLAUDE_CODE_ENTRYPOINT -u CLAUDE_CODE_SESSION_ID \
      -u CLAUDE_CODE_MESSAGING_SOCKET -u CLAUDE_CODE_MESSAGING_TOKEN -u CLAUDE_CODE_CHILD_NOTES_DIR -u CLAUDE_PID \
      -u CLAUDE_CODE_SESSION_ATTENDED -u CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS -u CLAUDE_CODE_ARTIFACT -u AI_AGENT \
      -u CLAUDE_AGENT_SDK_VERSION -u CLAUDE_EFFORT -u ORCA_PANE_KEY -u ORCA_AGENT_PANE \
      DOCKER_HOST=unix:///nonexistent/docker.sock \
    timeout 3000 claude -p --model claude-opus-5-5 --setting-sources project,local --strict-mcp-config \
      --permission-mode bypassPermissions --no-session-persistence \
      --disallowedTools "Bash(docker:*)" "Bash(psql:*)" "Bash(supabase:*)" "Bash(npx supabase:*)" "Bash(npm run db:*)" \
      --output-format stream-json --verbose -- "$prompt" > "$E/transcripts/$id.jsonl" 2> "$E/transcripts/$id.err" || echo "exit $?" >> "$E/transcripts/$id.err"
  echo "$id $(( $(date +%s) - start ))s" >> "$E/transcripts/durations.txt"
}

mkdir -p "$E/transcripts"
"$@"
