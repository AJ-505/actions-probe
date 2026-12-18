import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export type Finding = {
  path: string;
  line: number;
  rule: string;
  message: string;
};

export type SourceFileInput = {
  path: string;
  text: string;
};

export type AllowList = {
  readonly throws: Readonly<Record<string, string>>;
  readonly ambient: Readonly<Record<string, string>>;
  readonly log: Readonly<Record<string, string>>;
  readonly class: Readonly<Record<string, string>>;
  readonly cast: Readonly<Record<string, string>>;
};

type Hit = {
  line: number;
  rule: string;
  message: string;
};

const hit = (line: number, rule: string, message: string): Hit => ({ line, rule, message });

const clip = (text: string): string => {
  const flat = text.replace(/\s+/gu, ' ').trim();
  return flat.length <= 60 ? flat : `${flat.slice(0, 57)}...`;
};

const parse = (file: SourceFileInput): ts.SourceFile =>
  ts.createSourceFile(file.path, file.text, ts.ScriptTarget.Latest);

const lineOf = (source: ts.SourceFile, position: number): number =>
  source.getLineAndCharacterOfPosition(position).line + 1;

const walk = (node: ts.Node, visit: (node: ts.Node) => void): void => {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
};

const report = (path: string, hits: readonly Hit[]): Finding[] =>
  hits.map((entry) => ({ path, line: entry.line, rule: entry.rule, message: entry.message }));

export const sortFindings = (findings: readonly Finding[]): Finding[] =>
  findings.toSorted(
    (left, right) =>
      left.path.localeCompare(right.path) ||
      left.line - right.line ||
      left.rule.localeCompare(right.rule),
  );

const MASKED_LITERALS = new Set([
  ts.SyntaxKind.RegularExpressionLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
]);

const maskLiterals = (source: ts.SourceFile): string => {
  const characters = source.text.split('');
  walk(source, (node) => {
    if (!MASKED_LITERALS.has(node.kind)) return;
    for (let index = node.getStart(source); index < node.getEnd(); index += 1) {
      const character = characters[index];
      if (character !== undefined && character !== '\n' && character !== '\r') {
        characters[index] = ' ';
      }
    }
  });
  return characters.join('');
};

const collectComments = (source: ts.SourceFile): Hit[] => {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    false,
    ts.LanguageVariant.Standard,
    maskLiterals(source),
  );
  const hits: Hit[] = [];
  for (let kind = scanner.scan(); kind !== ts.SyntaxKind.EndOfFileToken; kind = scanner.scan()) {
    if (
      kind !== ts.SyntaxKind.SingleLineCommentTrivia &&
      kind !== ts.SyntaxKind.MultiLineCommentTrivia
    ) {
      continue;
    }
    hits.push(
      hit(
        lineOf(source, scanner.getTokenPos()),
        'no-comment',
        `remove this comment: ${clip(scanner.getTokenText())}`,
      ),
    );
  }
  return hits;
};

type LayerSpec = {
  readonly name: string;
  readonly packages: 'any-node' | readonly string[];
  readonly targets: readonly string[];
  readonly typeTargets: readonly string[];
  readonly extensions: readonly string[];
};

const PURE = ['src/core/', 'src/catalog/', 'src/engine/'];
const TUI = 'src/cli/tui/';

const defineLayer = (
  name: string,
  packages: 'any-node' | readonly string[],
  targets: readonly string[],
): LayerSpec => ({ name, packages, targets, typeTargets: targets, extensions: ['.ts'] });

const LAYER_TABLE: readonly LayerSpec[] = [
  defineLayer('src/core/', [], ['src/core/']),
  {
    ...defineLayer('src/catalog/', [], ['src/core/', 'src/catalog/', 'catalog/']),
    extensions: ['.ts', '.json'],
  },
  defineLayer('src/engine/', [], PURE),
  defineLayer(
    'src/state/',
    ['node:sqlite', 'node:fs', 'node:path', 'node:os'],
    [...PURE, 'src/state/'],
  ),
  defineLayer('src/drivers/', 'any-node', ['src/core/', 'src/catalog/', 'src/drivers/']),
  defineLayer('src/handoff/', 'any-node', [...PURE, 'src/state/', 'src/handoff/']),
  defineLayer('src/setup/', 'any-node', [...PURE, 'src/state/', 'src/drivers/', 'src/setup/']),
  defineLayer('src/session/', 'any-node', [
    ...PURE,
    'src/state/',
    'src/drivers/',
    'src/handoff/',
    'src/session/',
  ]),
  defineLayer(TUI, ['node:util'], [...PURE, TUI]),
  defineLayer('src/cli/', 'any-node', ['src/']),
];

const layerFor = (path: string): LayerSpec | null =>
  LAYER_TABLE.find((layer) => path.startsWith(layer.name)) ?? null;

type ModuleReference = {
  specifier: string;
  position: number;
  typeOnly: boolean;
};

const importIsTypeOnly = (node: ts.ImportDeclaration): boolean => {
  const clause = node.importClause;
  if (clause === undefined) return false;
  if (clause.isTypeOnly) return true;
  if (clause.name !== undefined) return false;
  const bindings = clause.namedBindings;
  return (
    bindings !== undefined &&
    ts.isNamedImports(bindings) &&
    bindings.elements.length > 0 &&
    bindings.elements.every((element) => element.isTypeOnly)
  );
};

const exportIsTypeOnly = (node: ts.ExportDeclaration): boolean => {
  if (node.isTypeOnly) return true;
  const clause = node.exportClause;
  return (
    clause !== undefined &&
    ts.isNamedExports(clause) &&
    clause.elements.length > 0 &&
    clause.elements.every((element) => element.isTypeOnly)
  );
};

const moduleReferences = (source: ts.SourceFile): ModuleReference[] => {
  const references: ModuleReference[] = [];
  walk(source, (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      references.push({
        specifier: node.moduleSpecifier.text,
        position: node.getStart(source),
        typeOnly: importIsTypeOnly(node),
      });
      return;
    }
    if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier !== undefined &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      references.push({
        specifier: node.moduleSpecifier.text,
        position: node.getStart(source),
        typeOnly: exportIsTypeOnly(node),
      });
      return;
    }
    if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      references.push({
        specifier: node.argument.literal.text,
        position: node.getStart(source),
        typeOnly: true,
      });
      return;
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const argument = node.arguments[0];
      if (argument !== undefined && ts.isStringLiteral(argument)) {
        references.push({
          specifier: argument.text,
          position: node.getStart(source),
          typeOnly: false,
        });
      }
    }
  });
  return references;
};

const targetAllowed = (targets: readonly string[], target: string): boolean =>
  targets.some((entry) => (entry.endsWith('/') ? target.startsWith(entry) : target === entry));

const extensionOf = (specifier: string): string => {
  const dot = specifier.lastIndexOf('.');
  return dot < 0 ? '' : specifier.slice(dot);
};

const collectLayers = (source: ts.SourceFile, path: string): Hit[] => {
  const layer = layerFor(path);
  if (layer === null) {
    return [hit(1, 'layer', `${path} is outside every layer of the table`)];
  }
  const hits: Hit[] = [];
  for (const reference of moduleReferences(source)) {
    const line = lineOf(source, reference.position);
    const kind = reference.typeOnly ? 'a type' : 'a value';
    if (reference.specifier.startsWith('node:')) {
      const allowed = layer.packages === 'any-node' || layer.packages.includes(reference.specifier);
      if (!allowed) {
        hits.push(
          hit(line, 'layer', `${reference.specifier} is not allowed in ${layer.name} as ${kind}`),
        );
      }
      continue;
    }
    if (!reference.specifier.startsWith('.')) {
      hits.push(
        hit(
          line,
          'zero-deps',
          `${reference.specifier} is a package; src/ imports only node: modules and relative files`,
        ),
      );
      continue;
    }
    const target = posix.normalize(posix.join(posix.dirname(path), reference.specifier));
    if (!layer.extensions.includes(extensionOf(reference.specifier))) {
      hits.push(
        hit(
          line,
          'import-extension',
          `${reference.specifier} must end in ${layer.extensions.join(' or ')}`,
        ),
      );
      continue;
    }
    const targets = reference.typeOnly ? layer.typeTargets : layer.targets;
    if (!targetAllowed(targets, target)) {
      hits.push(hit(line, 'layer', `${target} is not allowed in ${layer.name} as ${kind}`));
    }
  }
  return hits;
};

const ENTRY = 'src/cli/main.ts';
const ENTRY_STATIC_IMPORTS: ReadonlySet<string> = new Set(['./version.ts']);

const collectStartup = (source: ts.SourceFile, path: string): Hit[] =>
  path !== ENTRY
    ? []
    : source.statements
        .filter(ts.isImportDeclaration)
        .filter(
          (node) =>
            ts.isStringLiteral(node.moduleSpecifier) &&
            !importIsTypeOnly(node) &&
            !ENTRY_STATIC_IMPORTS.has(node.moduleSpecifier.text),
        )
        .map((node) =>
          hit(
            lineOf(source, node.getStart(source)),
            'startup',
            `${ENTRY} loads on every start; import ${node.moduleSpecifier.getText(source)} lazily with import() inside the command`,
          ),
        );

const collectThrows = (source: ts.SourceFile): Hit[] => {
  const hits: Hit[] = [];
  walk(source, (node) => {
    if (ts.isThrowStatement(node)) {
      hits.push(hit(lineOf(source, node.getStart(source)), 'no-throw', 'a throw statement'));
      return;
    }
    if (ts.isTryStatement(node)) {
      hits.push(hit(lineOf(source, node.getStart(source)), 'no-throw', 'a try statement'));
      return;
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'catch'
    ) {
      hits.push(hit(lineOf(source, node.getStart(source)), 'no-throw', 'a .catch call'));
    }
  });
  return hits;
};

const collectCasts = (source: ts.SourceFile): Hit[] => {
  const hits: Hit[] = [];
  const lineAt = (node: ts.Node): number => lineOf(source, node.getStart(source));
  walk(source, (node) => {
    if (ts.isAsExpression(node)) {
      const constant = ts.isTypeReferenceNode(node.type) && node.type.getText(source) === 'const';
      if (!constant) {
        hits.push(hit(lineAt(node), 'no-cast', `as ${clip(node.type.getText(source))}`));
      }
      return;
    }
    if (ts.isTypeAssertionExpression(node)) {
      hits.push(
        hit(lineAt(node), 'no-cast', `<${clip(node.type.getText(source))}> type assertion`),
      );
      return;
    }
    if (ts.isNonNullExpression(node)) {
      hits.push(hit(lineAt(node), 'no-cast', 'a non-null assertion'));
      return;
    }
    if (node.kind === ts.SyntaxKind.AnyKeyword) {
      hits.push(hit(lineAt(node), 'no-cast', 'the any keyword'));
    }
  });
  return hits;
};

const AMBIENT_LAYERS = [...PURE, TUI];
const RANDOM_LAYERS = [...PURE, TUI];
const RANDOM_CALLS: ReadonlySet<string> = new Set([
  'randomBytes',
  'randomUUID',
  'getRandomValues',
  'generateKeyPair',
  'generateKeyPairSync',
]);

const isIdentifier = (node: ts.Node, name: string): boolean =>
  ts.isIdentifier(node) && node.text === name;

const isMember = (node: ts.Node, owner: string, member: string): boolean =>
  ts.isPropertyAccessExpression(node) &&
  ts.isIdentifier(node.expression) &&
  node.expression.text === owner &&
  node.name.text === member;

const calledName = (expression: ts.Expression): string | null => {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return null;
};

const collectAmbient = (source: ts.SourceFile, path: string): Hit[] => {
  if (!AMBIENT_LAYERS.some((layer) => path.startsWith(layer))) return [];
  const randomness = RANDOM_LAYERS.some((layer) => path.startsWith(layer));
  const hits: Hit[] = [];
  const lineAt = (node: ts.Node): number => lineOf(source, node.getStart(source));
  walk(source, (node) => {
    if (isMember(node, 'Date', 'now')) {
      hits.push(hit(lineAt(node), 'no-ambient-time', 'Date.now reads the real clock'));
      return;
    }
    if (
      ts.isNewExpression(node) &&
      isIdentifier(node.expression, 'Date') &&
      (node.arguments === undefined || node.arguments.length === 0)
    ) {
      hits.push(hit(lineAt(node), 'no-ambient-time', 'new Date() reads the real clock'));
      return;
    }
    if (isMember(node, 'performance', 'now')) {
      hits.push(hit(lineAt(node), 'no-ambient-time', 'performance.now reads the real clock'));
      return;
    }
    if (isMember(node, 'Math', 'random')) {
      hits.push(hit(lineAt(node), 'no-ambient-time', 'Math.random is not the Random port'));
      return;
    }
    if (!randomness || !ts.isCallExpression(node)) return;
    const name = calledName(node.expression);
    if (name !== null && RANDOM_CALLS.has(name)) {
      hits.push(hit(lineAt(node), 'no-ambient-time', `${name} is not the Random port`));
    }
  });
  return hits;
};

const LOG_LAYERS = [...PURE, 'src/state/'];

const collectLogging = (source: ts.SourceFile, path: string): Hit[] => {
  if (!LOG_LAYERS.some((layer) => path.startsWith(layer))) return [];
  const hits: Hit[] = [];
  walk(source, (node) => {
    if (ts.isPropertyAccessExpression(node) && isIdentifier(node.expression, 'console')) {
      hits.push(
        hit(
          lineOf(source, node.getStart(source)),
          'no-log',
          'console is not allowed in the engine',
        ),
      );
    }
  });
  return hits;
};

const PARAMETER_PROPERTY_MODIFIERS: ReadonlySet<ts.SyntaxKind> = new Set([
  ts.SyntaxKind.PublicKeyword,
  ts.SyntaxKind.PrivateKeyword,
  ts.SyntaxKind.ProtectedKeyword,
  ts.SyntaxKind.ReadonlyKeyword,
]);

const collectErasable = (source: ts.SourceFile): Hit[] => {
  const hits: Hit[] = [];
  const lineAt = (node: ts.Node): number => lineOf(source, node.getStart(source));
  walk(source, (node) => {
    if (ts.isEnumDeclaration(node)) {
      hits.push(hit(lineAt(node), 'no-enum-namespace', 'an enum'));
      return;
    }
    if (ts.isModuleDeclaration(node)) {
      hits.push(hit(lineAt(node), 'no-enum-namespace', 'a namespace or module declaration'));
      return;
    }
    if (
      ts.isParameter(node) &&
      node.modifiers !== undefined &&
      node.modifiers.some((modifier) => PARAMETER_PROPERTY_MODIFIERS.has(modifier.kind))
    ) {
      hits.push(hit(lineAt(node), 'no-enum-namespace', 'a constructor parameter property'));
      return;
    }
    if (ts.canHaveDecorators(node)) {
      const decorators = ts.getDecorators(node);
      if (decorators !== undefined && decorators.length > 0) {
        hits.push(hit(lineAt(node), 'no-enum-namespace', 'a decorator'));
      }
    }
  });
  return hits;
};

const collectClasses = (source: ts.SourceFile): Hit[] => {
  const hits: Hit[] = [];
  walk(source, (node) => {
    if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
      hits.push(hit(lineOf(source, node.getStart(source)), 'no-class', 'a class'));
    }
  });
  return hits;
};

const collectReexports = (source: ts.SourceFile): Hit[] => {
  if (source.statements.length === 0) return [];
  const onlyReexports = source.statements.every(
    (statement) => ts.isExportDeclaration(statement) && statement.moduleSpecifier !== undefined,
  );
  if (!onlyReexports) return [];
  return [hit(1, 'no-reexport-file', 'this file only re-exports; delete it')];
};

const ALLOW_RULES = {
  throws: 'no-throw',
  ambient: 'no-ambient-time',
  log: 'no-log',
  class: 'no-class',
  cast: 'no-cast',
} as const;

type AllowKey = keyof typeof ALLOW_RULES;

const ALLOW_KEYS: readonly AllowKey[] = ['throws', 'ambient', 'log', 'class', 'cast'];

const ALLOW_PATH = 'scripts/guard-allow.json';

export const checkComments = (file: SourceFileInput): Finding[] =>
  report(file.path, collectComments(parse(file)));

export const checkLayers = (file: SourceFileInput): Finding[] =>
  report(file.path, collectLayers(parse(file), file.path));

export const checkThrows = (file: SourceFileInput): Finding[] =>
  report(file.path, collectThrows(parse(file)));

export const checkCasts = (file: SourceFileInput): Finding[] =>
  report(file.path, collectCasts(parse(file)));

export const checkAmbientTime = (file: SourceFileInput): Finding[] =>
  report(file.path, collectAmbient(parse(file), file.path));

export const checkLogging = (file: SourceFileInput): Finding[] =>
  report(file.path, collectLogging(parse(file), file.path));

export const checkErasable = (file: SourceFileInput): Finding[] =>
  report(file.path, collectErasable(parse(file)));

export const checkClasses = (file: SourceFileInput): Finding[] =>
  report(file.path, collectClasses(parse(file)));

export const checkStartup = (file: SourceFileInput): Finding[] =>
  report(file.path, collectStartup(parse(file), file.path));

export const checkReexportFiles = (file: SourceFileInput): Finding[] =>
  report(file.path, collectReexports(parse(file)));

export const checkSource = (file: SourceFileInput): Finding[] => {
  const source = parse(file);
  return report(file.path, [
    ...collectComments(source),
    ...collectLayers(source, file.path),
    ...collectThrows(source),
    ...collectCasts(source),
    ...collectAmbient(source, file.path),
    ...collectLogging(source, file.path),
    ...collectErasable(source),
    ...collectClasses(source),
    ...collectReexports(source),
    ...collectStartup(source, file.path),
  ]);
};

export const applyAllowList = (allow: AllowList, findings: readonly Finding[]): Finding[] =>
  findings.filter(
    (finding) =>
      !ALLOW_KEYS.some(
        (key) => ALLOW_RULES[key] === finding.rule && Object.hasOwn(allow[key], finding.path),
      ),
  );

export const checkAllowList = (
  allow: AllowList,
  findings: readonly Finding[],
  paths: ReadonlySet<string>,
): Finding[] => {
  const hits: Hit[] = [];
  for (const key of ALLOW_KEYS) {
    for (const [path, reason] of Object.entries(allow[key])) {
      if (reason.trim().length < 20) {
        hits.push(
          hit(1, 'allow-list', `${key} entry ${path} needs a reason of at least 20 characters`),
        );
      }
      if (!paths.has(path)) {
        hits.push(hit(1, 'allow-list', `${key} entry ${path} names a file that does not exist`));
        continue;
      }
      const needed = findings.some(
        (finding) => finding.path === path && finding.rule === ALLOW_RULES[key],
      );
      if (!needed) {
        hits.push(hit(1, 'allow-list', `${key} entry ${path} no longer needs an exemption`));
      }
    }
  }
  return report(ALLOW_PATH, hits);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const reasonsOf = (value: unknown, key: string): Readonly<Record<string, string>> => {
  if (value === undefined) return {};
  if (!isRecord(value)) throw new Error(`scripts/guard-allow.json: ${key} must be an object`);
  const reasons: Record<string, string> = {};
  for (const [path, reason] of Object.entries(value)) {
    if (typeof reason !== 'string') {
      throw new Error(`scripts/guard-allow.json: the reason for ${key} ${path} must be a string`);
    }
    reasons[path] = reason;
  }
  return reasons;
};

const readAllowList = (root: string): AllowList => {
  const text = readFileSync(join(root, ALLOW_PATH), 'utf8');
  const parsed: unknown = JSON.parse(text);
  if (!isRecord(parsed)) throw new Error('scripts/guard-allow.json must be an object');
  return {
    throws: reasonsOf(parsed.throws, 'throws'),
    ambient: reasonsOf(parsed.ambient, 'ambient'),
    log: reasonsOf(parsed.log, 'log'),
    class: reasonsOf(parsed.class, 'class'),
    cast: reasonsOf(parsed.cast, 'cast'),
  };
};

const collectFiles = (directory: string, extensions?: readonly string[]): string[] => {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(path, extensions));
      continue;
    }
    if (
      extensions === undefined ||
      extensions.some((extension) => entry.name.endsWith(extension))
    ) {
      files.push(path);
    }
  }
  return files.toSorted();
};

const main = (): void => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const toRepoPath = (path: string): string => relative(root, path).split(sep).join('/');
  const srcPaths = collectFiles(join(root, 'src')).map(toRepoPath);
  const checkedPaths = collectFiles(join(root, 'src'), ['.ts', '.js']).map(toRepoPath);
  const files = checkedPaths.map((path) => ({
    path,
    text: readFileSync(join(root, path), 'utf8'),
  }));
  const allow = readAllowList(root);
  const raw = files.flatMap((file) => checkSource(file));
  const findings = sortFindings([
    ...applyAllowList(allow, raw),
    ...checkAllowList(allow, raw, new Set(srcPaths)),
  ]);
  for (const finding of findings) {
    console.log(`${finding.path}:${finding.line} ${finding.rule} ${finding.message}`);
  }
  console.log(`guard: ${findings.length} finding(s) in ${checkedPaths.length} file(s)`);
  process.exitCode = findings.length === 0 ? 0 : 1;
};

const invoked = process.argv[1];
if (invoked !== undefined && resolve(invoked) === fileURLToPath(import.meta.url)) main();
