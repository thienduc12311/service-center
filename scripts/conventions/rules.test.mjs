// Each rule must catch its bad case and pass its good case, so a rule can't silently go vacuous.
// Run: node --test scripts/conventions/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';
import { destructiveNeedsApproval, migrationFilenames, migrationsImmutable, rlsOnPublicTables } from './sql-rules.mjs';
import {
  adminDbAllowlist, backendNoConsoleLog, noAny, noEmptyCatch, noTsSuppress, queryKeysOrgScoped, routeLocalSchemas, sharedRootImport,
} from './ts-rules.mjs';

const src = (code, rel = 'backend/src/services/x.ts') =>
  [ts.createSourceFile(rel, code, ts.ScriptTarget.Latest, true, rel.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS), rel];
const count = (rule, code, rel) => rule(...src(code, rel)).length;

test('no-any', () => {
  assert.equal(count(noAny, 'const a: any = 1; function f(x: Record<string, any>) {} const b = 1 as any;'), 3);
  assert.equal(count(noAny, 'const a: unknown = 1; const company = "any";'), 0);
});

test('no-ts-suppress', () => {
  assert.equal(count(noTsSuppress, '// @ts-ignore\nconst a = 1;\n/* @ts-expect-error */\n'), 2);
  assert.equal(count(noTsSuppress, 'const s = "@ts-ignore in a string";'), 0);
});

test('no-empty-catch', () => {
  assert.equal(count(noEmptyCatch, 'try { f(); } catch {}'), 1);
  assert.equal(count(noEmptyCatch, 'try { f(); } catch { /* optional cache: a miss is fine */ }'), 0);
  assert.equal(count(noEmptyCatch, 'try { f(); } catch (e) { throw e; }'), 0);
});

test('backend-no-console-log', () => {
  assert.equal(count(backendNoConsoleLog, 'console.log(token);'), 1);
  assert.equal(count(backendNoConsoleLog, 'console.info("ok"); console.error(e);'), 0);
  assert.equal(count(backendNoConsoleLog, 'console.log(1);', 'frontend/src/a.ts'), 0);
  assert.equal(count(backendNoConsoleLog, 'console.log(1);', 'backend/src/a.test.ts'), 0);
});

test('shared-root-import', () => {
  assert.equal(count(sharedRootImport, "import { x } from '@service-center/shared/src/lib/x';", 'frontend/src/a.ts'), 1);
  assert.equal(count(sharedRootImport, "import { x } from '@service-center/shared';", 'frontend/src/a.ts'), 0);
  // Subpaths declared in packages/shared/package.json `exports` are public entry points.
  assert.equal(count(sharedRootImport, "import { x } from '@service-center/shared/i18n/engine-core';", 'frontend/src/a.ts'), 0);
  assert.equal(count(sharedRootImport, "import { x } from '@service-center/shared/i18n/engine';", 'frontend/src/a.ts'), 1);
});

test('route-local-schemas', () => {
  const rel = 'backend/src/routes/things.ts';
  assert.equal(count(routeLocalSchemas, 'const createThingBody = z.object({ a: z.string() }).strict();', rel), 1);
  assert.equal(count(routeLocalSchemas, 'const listThingsQuerySchema = z.object({ a: z.string() });', rel), 0);
  assert.equal(count(routeLocalSchemas, 'const body = z.object({});', 'backend/src/services/x.ts'), 0);
});

test('admin-db-allowlist', () => {
  const rule = adminDbAllowlist({ 'backend/src/services/listed.ts': 'reason' });
  const code = "import { adminDb, userDb } from '../lib/supabase.js';";
  assert.equal(rule(...src(code, 'backend/src/services/new.ts')).length, 1);
  assert.equal(rule(...src(code, 'backend/src/services/listed.ts')).length, 0);
  assert.equal(rule(...src("import { userDb } from '../lib/supabase.js';", 'backend/src/services/new.ts')).length, 0);
});

test('query-keys-org-scoped', () => {
  const rel = 'frontend/src/hooks/queries.ts';
  const good = 'const keys = { all: (org: string | null) => ["org", org] as const, people: (org: string | null) => [...keys.all(org), "people"] as const };';
  const bad = 'const keys = { all: (org: string | null) => ["org", org] as const, people: (org: string | null) => ["people"] as const };';
  assert.equal(count(queryKeysOrgScoped, good, rel), 0);
  assert.equal(count(queryKeysOrgScoped, bad, rel), 1);
});

const mig = (name, sql) => ({ name, sql });

test('migration-filename', () => {
  assert.equal(migrationFilenames([mig('20260101000000_a.sql', ''), mig('bad-name.sql', '')]).length, 1);
  assert.equal(migrationFilenames([mig('20260101000000_a.sql', ''), mig('20260101000000_b.sql', '')]).length, 1);
});

test('rls-on-public-tables', () => {
  const files = [
    mig('1_a.sql', 'create table public.things (id uuid);\ncreate table private.keys (id uuid);\n-- create table public.in_comment'),
    mig('2_b.sql', 'create table if not exists widgets (id uuid);\nalter table public.widgets  enable  row level security;'),
  ];
  const v = rlsOnPublicTables(files);
  assert.deepEqual(v.map((x) => x.message.split(' ')[0]), ['public.things']);
});

test('migrations-immutable', () => {
  const base = [mig('1_a.sql', 'select 1;\n'), mig('2_b.sql', 'select 2;\n')];
  assert.equal(migrationsImmutable([mig('1_a.sql', 'select 1;\n'), mig('2_b.sql', 'select 2;\n'), mig('3_c.sql', '')], base).length, 0);
  assert.equal(migrationsImmutable([mig('1_a.sql', 'select 99;\n')], base).length, 2);
  assert.equal(migrationsImmutable([], null).length, 0);
});

test('destructive-needs-approval and migration-order', () => {
  const base = [mig('20260101000000_a.sql', 'drop table old;')];
  const newer = (sql) => [...base, mig('20260202000000_b.sql', sql)];
  assert.equal(destructiveNeedsApproval(newer('alter table t drop column c;'), base).length, 1);
  assert.equal(destructiveNeedsApproval(newer('-- destructive-ok: column unused since v2, approved by owner\nalter table t drop column c;'), base).length, 0);
  assert.equal(destructiveNeedsApproval(newer("-- we never drop table here\nselect 'truncate';"), base).length, 0);
  assert.equal(destructiveNeedsApproval([...base, mig('20250101000000_early.sql', 'select 1;')], base)[0].rule, 'migration-order');
});
