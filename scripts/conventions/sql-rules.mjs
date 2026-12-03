// Migration rules. `files` is [{ name, sql }] for supabase/migrations in
// order; `baseFiles` is the same for the merge base with main (null when git
// history is unavailable, which skips the history rules).

/** Strips -- and /* *\/ comments and quoted strings so keywords in prose do not match. */
export const stripSqlNoise = (sql) => sql
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/--[^\n]*/g, ' ')
  .replace(/'(?:[^']|'')*'/g, "''");

const FILENAME = /^\d{14}_[a-z0-9_]+\.sql$/;

export const migrationFilenames = (files) => {
  const out = [];
  const seen = new Map();
  for (const { name } of files) {
    if (!FILENAME.test(name)) {
      out.push({ rule: 'migration-filename', file: `supabase/migrations/${name}`, line: 1, message: 'Name migrations <YYYYMMDDHHMMSS>_<snake_case>.sql (use `npm run db:diff -- <name>` or `supabase migration new`).' });
      continue;
    }
    const stamp = name.slice(0, 14);
    if (seen.has(stamp)) {
      out.push({ rule: 'migration-filename', file: `supabase/migrations/${name}`, line: 1, message: `Timestamp ${stamp} is already used by ${seen.get(stamp)}; pick a later one.` });
    }
    seen.set(stamp, name);
  }
  return out;
};

/** Every public table enables RLS in some migration: RLS is the tenant boundary, not the API. */
export const rlsOnPublicTables = (files) => {
  const created = new Map();
  const enabled = new Set();
  for (const { name, sql } of files) {
    const clean = stripSqlNoise(sql).toLowerCase();
    for (const m of clean.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:(\w+)\.)?(\w+)/g)) {
      if ((m[1] ?? 'public') === 'public' && !created.has(m[2])) created.set(m[2], name);
    }
    for (const m of clean.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?(\w+)\s+enable\s+row\s+level\s+security/g)) {
      enabled.add(m[1]);
    }
  }
  return [...created].filter(([table]) => !enabled.has(table)).map(([table, name]) => ({
    rule: 'rls-on-public-tables',
    file: `supabase/migrations/${name}`,
    line: 1,
    message: `public.${table} never enables row level security. Add \`alter table public.${table} enable row level security;\` and policies for select/insert/update/delete (or put it in the private schema).`,
  }));
};

/** Applied migrations are history: change the schema with a new migration instead of editing an old one. */
export const migrationsImmutable = (files, baseFiles) => {
  if (!baseFiles) return [];
  const now = new Map(files.map((f) => [f.name, f.sql]));
  return baseFiles.filter((f) => now.get(f.name) !== f.sql).map((f) => ({
    rule: 'migrations-immutable',
    file: `supabase/migrations/${f.name}`,
    line: 1,
    message: now.has(f.name)
      ? 'This migration is already on main; revert the edit and put the change in a new migration.'
      : 'This migration is already on main and was deleted or renamed; restore it.',
  }));
};

const DESTRUCTIVE = /\b(drop\s+table|drop\s+column|truncate|alter\s+column\s+\w+\s+(?:set\s+data\s+)?type)\b/i;
const APPROVED = /--\s*destructive-ok:\s*\S/i;

/** New migrations that drop or retype data need an explicit, reviewed justification. */
export const destructiveNeedsApproval = (files, baseFiles) => {
  if (!baseFiles) return [];
  const base = new Set(baseFiles.map((f) => f.name));
  const lastBase = [...base].sort().at(-1) ?? '';
  const out = [];
  for (const { name, sql } of files) {
    if (base.has(name)) continue;
    if (name < lastBase) {
      out.push({ rule: 'migration-order', file: `supabase/migrations/${name}`, line: 1, message: `New migrations must sort after ${lastBase}, the latest one on main.` });
    }
    const m = stripSqlNoise(sql).match(DESTRUCTIVE);
    if (m && !APPROVED.test(sql)) {
      out.push({
        rule: 'destructive-needs-approval',
        file: `supabase/migrations/${name}`,
        line: 1,
        message: `"${m[0]}" loses data. Prefer add → backfill → switch → remove; if this is approved, add a "-- destructive-ok: <reason and approver>" comment.`,
      });
    }
  }
  return out;
};

export const sqlRules = [migrationFilenames, rlsOnPublicTables, migrationsImmutable, destructiveNeedsApproval];
