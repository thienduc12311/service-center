// TypeScript source rules. Each rule takes (sourceFile, relPath) and returns
// violations; the message is what an agent or reviewer sees, so it says what
// to do instead.
import { readFileSync } from 'node:fs';
import ts from 'typescript';

/** @typedef {{ rule: string; file: string; line: number; message: string }} Violation */

const isTest = (rel) => /\.test\.tsx?$/.test(rel) || rel.includes('/__tests__/');

/** @returns {Violation} */
const at = (rule, sf, rel, node, message) => ({
  rule,
  file: rel,
  line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
  message,
});

const walk = (node, visit) => {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
};

export const noAny = (sf, rel) => {
  const out = [];
  walk(sf, (node) => {
    if (node.kind === ts.SyntaxKind.AnyKeyword) {
      out.push(at('no-any', sf, rel, node, 'Use a named type, a generic, or `unknown` narrowed at the boundary instead of `any`.'));
    }
  });
  return out;
};

const SUPPRESS = /@ts-(ignore|nocheck|expect-error)\b/;
export const noTsSuppress = (sf, rel) => {
  const out = [];
  const text = sf.getFullText();
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, sf.languageVariant, text);
  for (let kind = scanner.scan(); kind !== ts.SyntaxKind.EndOfFileToken; kind = scanner.scan()) {
    if ((kind === ts.SyntaxKind.SingleLineCommentTrivia || kind === ts.SyntaxKind.MultiLineCommentTrivia)
      && SUPPRESS.test(scanner.getTokenText())) {
      out.push({
        rule: 'no-ts-suppress',
        file: rel,
        line: sf.getLineAndCharacterOfPosition(scanner.getTokenStart()).line + 1,
        message: 'Fix the type error instead of suppressing it (@ts-ignore / @ts-nocheck / @ts-expect-error).',
      });
    }
  }
  return out;
};

/** A catch block must handle, convert, log or rethrow — or say in a comment why ignoring is correct. */
export const noEmptyCatch = (sf, rel) => {
  const out = [];
  walk(sf, (node) => {
    if (!ts.isCatchClause(node) || node.block.statements.length > 0) return;
    const inner = sf.getFullText().slice(node.block.getStart(sf) + 1, node.block.getEnd() - 1);
    if (!/\/\/|\/\*/.test(inner)) {
      out.push(at('no-empty-catch', sf, rel, node, 'Handle, convert, log or rethrow the error; if ignoring it is correct, say why in a comment inside the block.'));
    }
  });
  return out;
};

/** Backend logs through console.info/warn/error; console.log/debug is leftover debugging. */
export const backendNoConsoleLog = (sf, rel) => {
  if (!rel.startsWith('backend/src/') || isTest(rel)) return [];
  const out = [];
  walk(sf, (node) => {
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'console'
      && ['log', 'debug', 'trace'].includes(node.name.text)) {
      out.push(at('backend-no-console-log', sf, rel, node, `Remove console.${node.name.text}; use console.info/warn/error, and never log tokens, secrets or request bodies (see lib/redact.ts).`));
    }
  });
  return out;
};

const sharedManifest = new URL('../../packages/shared/package.json', import.meta.url);
const sharedEntryPoints = new Set(
  Object.keys(JSON.parse(readFileSync(sharedManifest, 'utf8')).exports ?? {})
    .map((key) => key.replace(/^\./, '@service-center/shared')),
);

/**
 * Everything crossing the package boundary goes through an entry point declared
 * in packages/shared/package.json `exports` (the root, or a split-out subpath).
 */
export const sharedRootImport = (sf, rel, entryPoints = sharedEntryPoints) => {
  const out = [];
  walk(sf, (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier
      && ts.isStringLiteral(node.moduleSpecifier) && node.moduleSpecifier.text.startsWith('@service-center/shared/')
      && !entryPoints.has(node.moduleSpecifier.text)) {
      out.push(at('shared-root-import', sf, rel, node, "Import from '@service-center/shared' (export the symbol from packages/shared/src/index.ts), or from a subpath declared in packages/shared/package.json `exports`."));
    }
  });
  return out;
};

const isZodObjectCall = (expr) => {
  // Unwrap z.object({...}).strict().refine(...) chains down to the root call.
  let e = expr;
  while (e && ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression)) {
    const target = e.expression.expression;
    if (ts.isIdentifier(target) && target.text === 'z') return e.expression.name.text === 'object';
    e = target;
  }
  return false;
};

/** Request bodies are validated by Zod schemas in packages/shared; routes may only add query/param parsers. */
export const routeLocalSchemas = (sf, rel) => {
  if (!/^backend\/src\/routes\/[^/]+\.ts$/.test(rel) || isTest(rel)) return [];
  const out = [];
  walk(sf, (node) => {
    if (ts.isVariableDeclaration(node) && node.initializer && isZodObjectCall(node.initializer)
      && ts.isIdentifier(node.name) && !/(Query|Params)Schema$/.test(node.name.text)) {
      out.push(at('route-local-schemas', sf, rel, node, `Move ${node.name.text} to packages/shared/src/schemas/ and export it; only *QuerySchema/*ParamsSchema may live in a route.`));
    }
  });
  return out;
};

/**
 * adminDb bypasses RLS. Each importer is listed (with the reason it needs the
 * service role) so a new one is a deliberate, reviewed decision.
 */
export const adminDbAllowlist = (allowlist) => (sf, rel) => {
  if (!rel.startsWith('backend/src/') || isTest(rel) || rel === 'backend/src/lib/supabase.ts') return [];
  const out = [];
  walk(sf, (node) => {
    if (ts.isImportDeclaration(node) && node.importClause?.namedBindings && ts.isNamedImports(node.importClause.namedBindings)
      && node.importClause.namedBindings.elements.some((el) => (el.propertyName ?? el.name).text === 'adminDb')
      && !(rel in allowlist)) {
      out.push(at('admin-db-allowlist', sf, rel, node,
        'adminDb bypasses RLS. Prefer req.db. If the caller genuinely cannot do this under RLS, verify org membership in code first, '
        + 'then add this file with its reason to scripts/conventions/admin-db-allowlist.json.'));
    }
  });
  return out;
};

/** Keys deliberately scoped to the login, not an organization (they must work before joining one). */
const LOGIN_SCOPED_KEYS = new Set(['accountDeletionPlan']);

/** Every TanStack Query key starts with keys.all(org) so switching organization never shows another tenant's cache. */
export const queryKeysOrgScoped = (sf, rel) => {
  if (rel !== 'frontend/src/hooks/queries.ts') return [];
  const out = [];
  walk(sf, (node) => {
    if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name) || node.name.text !== 'keys'
      || !node.initializer || !ts.isObjectLiteralExpression(node.initializer)) return;
    for (const prop of node.initializer.properties) {
      if (!ts.isPropertyAssignment(prop) || !ts.isIdentifier(prop.name) || prop.name.text === 'all' || LOGIN_SCOPED_KEYS.has(prop.name.text)) continue;
      const fn = prop.initializer;
      const firstParam = ts.isArrowFunction(fn) && fn.parameters[0] && ts.isIdentifier(fn.parameters[0].name) ? fn.parameters[0].name.text : null;
      let body = ts.isArrowFunction(fn) ? fn.body : null;
      while (body && (ts.isAsExpression(body) || ts.isParenthesizedExpression(body))) body = body.expression;
      const head = body && ts.isArrayLiteralExpression(body) ? body.elements[0] : null;
      const call = head && ts.isSpreadElement(head) ? head.expression : null;
      const ok = firstParam && call && ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression)
        && ts.isIdentifier(call.expression.expression) && call.expression.expression.text === 'keys'
        && call.arguments[0] && ts.isIdentifier(call.arguments[0]) && call.arguments[0].text === firstParam;
      if (!ok) {
        out.push(at('query-keys-org-scoped', sf, rel, prop, `keys.${prop.name.text} must take org first and start with ...keys.<parent>(org, …).`));
      }
    }
  });
  return out;
};

export const tsRules = (allowlist) => [
  noAny, noTsSuppress, noEmptyCatch, backendNoConsoleLog, sharedRootImport, routeLocalSchemas,
  adminDbAllowlist(allowlist), queryKeysOrgScoped,
];
