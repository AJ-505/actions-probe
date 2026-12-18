import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkAmbientTime, checkLayers, checkStartup } from '../../scripts/guard.ts';

const rules = (path: string, text: string): string[] =>
  checkStartup({ path, text }).map((finding) => finding.rule);

const layered = (text: string): string[] =>
  checkLayers({ path: 'src/cli/tui/render.ts', text }).map((finding) => finding.rule);

const ambient = (text: string): string[] =>
  checkAmbientTime({ path: 'src/cli/tui/format.ts', text }).map((finding) => finding.rule);

test('the entry may import only the version statically', () => {
  assert.deepEqual(rules('src/cli/main.ts', "import { VERSION } from './version.ts';\n"), []);
});

test('the entry may not import a command statically', () => {
  assert.deepEqual(
    rules('src/cli/main.ts', "import { routeEntry } from './commands/route.ts';\n"),
    ['startup'],
  );
});

test('the entry may not import a node module statically', () => {
  assert.deepEqual(rules('src/cli/main.ts', "import { readFileSync } from 'node:fs';\n"), [
    'startup',
  ]);
});

test('the entry may load commands with import()', () => {
  const text = "const load = async () => (await import('./commands/route.ts')).routeEntry;\n";
  assert.deepEqual(rules('src/cli/main.ts', text), []);
});

test('the entry may import types statically', () => {
  assert.deepEqual(rules('src/cli/main.ts', "import type { Ui } from './ui.ts';\n"), []);
});

test('other files may import what their layer allows', () => {
  assert.deepEqual(rules('src/cli/context.ts', "import { join } from 'node:path';\n"), []);
});

test('the tui render layer may not reach the state or the session', () => {
  assert.equal(layered("import { openStore } from '../../state/store.ts';\n").length, 1);
  assert.equal(layered("import { readFileSync } from 'node:fs';\n").length, 1);
  assert.deepEqual(layered("import { seg } from './line.ts';\n"), []);
  assert.deepEqual(layered("import { stripVTControlCharacters } from 'node:util';\n"), []);
});

test('the tui render layer may not read the real clock', () => {
  assert.deepEqual(ambient('export const now = (): number => Date.now();\n'), ['no-ambient-time']);
  assert.deepEqual(ambient('export const at = (ms: number): Date => new Date(ms);\n'), []);
});
