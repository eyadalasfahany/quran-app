import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import ts from 'typescript';

/**
 * A worklet runs on the UI thread. Calling an app function there that is not itself a worklet kills the app on a device,
 * and no unit test sees it, because Jest runs worklets on the JS thread. The booklet page's zoom crashed this way
 * (26 Dec 2026). This reads the source: inside each function marked 'worklet', every plain call to an app function must
 * reach one that is marked too.
 */
const SRC = join(process.cwd(), 'src');

type Fn = ts.ArrowFunction | ts.FunctionExpression | ts.FunctionDeclaration;
const isFn = (node: ts.Node | undefined): node is Fn =>
  node !== undefined && (ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node));
const isWorklet = (fn: Fn): boolean =>
  fn.body !== undefined &&
  ts.isBlock(fn.body) &&
  fn.body.statements.some((s) => ts.isExpressionStatement(s) && ts.isStringLiteral(s.expression) && s.expression.text === 'worklet');

const parsed = new Map<string, ts.SourceFile>();
function parse(path: string): ts.SourceFile {
  const known = parsed.get(path);
  if (known) return known;
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  parsed.set(path, source);
  return source;
}

function resolve(from: string, specifier: string): string | null {
  if (!specifier.startsWith('.') && !specifier.startsWith('@/')) return null;
  const base = specifier.startsWith('@/') ? join(SRC, specifier.slice(2)) : join(dirname(from), specifier);
  return [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts'), join(base, 'index.tsx')].find(existsSync) ?? null;
}

/** The function `name` stands for in a file: declared anywhere in it, imported, or re-exported. Null when it is not an app function. */
function findFn(path: string, name: string, seen = new Set<string>()): Fn | null {
  const key = `${path}#${name}`;
  if (seen.has(key)) return null;
  seen.add(key);
  const source = parse(path);
  let found: Fn | null = null;
  const local = (node: ts.Node): void => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) found = node;
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name && isFn(node.initializer)) found = node.initializer;
    if (!found) ts.forEachChild(node, local);
  };
  local(source);
  if (found) return found;
  for (const statement of source.statements) {
    const from = (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) && statement.moduleSpecifier;
    if (!from || !ts.isStringLiteral(from)) continue;
    const target = resolve(path, from.text);
    if (target === null) continue;
    const named = ts.isImportDeclaration(statement) ? statement.importClause?.namedBindings : statement.exportClause;
    if (named && (ts.isNamedImports(named) || ts.isNamedExports(named))) {
      const item = [...named.elements].find((element) => element.name.text === name);
      if (item) return findFn(target, (item.propertyName ?? item.name).text, seen);
    } else if (ts.isExportDeclaration(statement) && !statement.exportClause) {
      const through = findFn(target, name, seen);
      if (through) return through;
    }
  }
  return null;
}

function badCalls(path: string): string[] {
  const source = parse(path);
  const bad: string[] = [];
  const visit = (node: ts.Node, inWorklet: boolean): void => {
    const inside = inWorklet || (isFn(node) && isWorklet(node));
    if (inside && ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const target = findFn(path, node.expression.text);
      if (target !== null && !isWorklet(target)) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        bad.push(`${relative(SRC, path)}:${line + 1} ${node.expression.text}()`);
      }
    }
    ts.forEachChild(node, (child) => visit(child, inside));
  };
  visit(source, false);
  return bad;
}

function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return files(path);
    return /\.tsx?$/u.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
  });
}

it('calls only worklets from a worklet', () => {
  const withWorklets = files(SRC).filter((path) => readFileSync(path, 'utf8').includes("'worklet'"));

  expect(withWorklets.length).toBeGreaterThan(5);
  expect(withWorklets.flatMap(badCalls)).toEqual([]);
});
