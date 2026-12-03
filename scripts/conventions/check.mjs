#!/usr/bin/env node
// Repository conventions that used to live as prose in CLAUDE.md, enforced.
// Run: npm run lint   (CONVENTIONS_BASE=<ref> overrides the migration base; default: merge-base with origin/main or main)
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { sqlRules } from './sql-rules.mjs';
import { tsRules } from './ts-rules.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TS_ROOTS = ['backend/src', 'frontend/src', 'admin/src', 'mobile/app', 'mobile/src', 'packages/shared/src'];
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.expo']);
const MIGRATIONS = 'supabase/migrations';

const listFiles = (dir, keep) => {
  const out = [];
  let entries;
  try { entries = readdirSync(join(ROOT, dir)); } catch { return out; } // optional root: not every checkout has every package
  for (const name of entries) {
    const rel = `${dir}/${name}`;
    if (statSync(join(ROOT, rel)).isDirectory()) {
      if (!SKIP_DIRS.has(name)) out.push(...listFiles(rel, keep));
    } else if (keep(name)) out.push(rel);
  }
  return out;
};

const gitRaw = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
const git = (...args) => gitRaw(...args).trim();

const baseRef = () => {
  if (process.env.CONVENTIONS_BASE) return git('rev-parse', process.env.CONVENTIONS_BASE);
  for (const ref of ['origin/main', 'main']) {
    try { return git('merge-base', 'HEAD', ref); } catch { /* ref absent in this clone; try the next */ }
  }
  return null;
};

const migrationsAt = (ref) => git('ls-tree', '--name-only', `${ref}:${MIGRATIONS}`).split('\n').filter((n) => n.endsWith('.sql'))
  .sort().map((name) => ({ name, sql: gitRaw('show', `${ref}:${MIGRATIONS}/${name}`) }));

export const runAll = () => {
  const allowlist = JSON.parse(readFileSync(join(ROOT, 'scripts/conventions/admin-db-allowlist.json'), 'utf8'));
  const rules = tsRules(allowlist);
  const violations = [];
  for (const rel of TS_ROOTS.flatMap((d) => listFiles(d, (n) => /\.tsx?$/.test(n) && !n.endsWith('.d.ts')))) {
    const text = readFileSync(join(ROOT, rel), 'utf8');
    const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, rel.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    for (const rule of rules) violations.push(...rule(sf, rel));
  }
  for (const listed of Object.keys(allowlist)) {
    try { statSync(join(ROOT, listed)); } catch {
      violations.push({ rule: 'admin-db-allowlist', file: 'scripts/conventions/admin-db-allowlist.json', line: 1, message: `${listed} no longer exists; remove it from the allowlist.` });
    }
  }
  const files = listFiles(MIGRATIONS, (n) => n.endsWith('.sql')).sort()
    .map((rel) => ({ name: relative(MIGRATIONS, rel), sql: readFileSync(join(ROOT, rel), 'utf8') }));
  let base = null;
  try { const ref = baseRef(); base = ref ? migrationsAt(ref) : null; } catch { base = null; } // no git history: history rules are skipped
  for (const rule of sqlRules) violations.push(...rule(files, base));
  return { violations, historyChecked: base !== null };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { violations, historyChecked } = runAll();
  for (const v of violations) console.error(`${v.file}:${v.line}  [${v.rule}] ${v.message}`);
  if (!historyChecked) console.error('note: no main history found; migration immutability/destructive checks skipped');
  console.error(violations.length ? `\n${violations.length} convention violation(s)` : 'conventions: ok');
  process.exit(violations.length ? 1 : 0);
}
