import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { stripVTControlCharacters } from 'node:util';
import type { Context } from '../../src/cli/context.ts';
import {
  lanesReport,
  modelsReport,
  routeReport,
  statusReport,
  tiersReport,
} from '../../src/cli/commands/tui-reports.ts';
import { createUi } from '../../src/cli/ui.ts';
import type { LaneReadiness } from '../../src/setup/readiness.ts';
import { worldFrom } from '../../src/state/world.ts';
import { runProcess } from '../../src/drivers/process.ts';
import { openContext } from '../../src/cli/context.ts';
import { expandHomePath } from '../../src/cli/tui/format.ts';
import { atPathTokenStart, lineStart, moveCursorLine, setBuffer } from '../../src/cli/tui/input.ts';
import { createKeyParser } from '../../src/cli/tui/keys.ts';
import {
  applyEndKey,
  clearTurnHint,
  emptyHistory,
  filePickerCancel,
  filePickerChoice,
  promptHistory,
  rememberHistory,
} from '../../src/cli/tui/prompt.ts';
import {
  renderScreen,
  screenTranscriptLayout,
  transcriptWidth,
  type Entry,
  type ScreenState,
} from '../../src/cli/tui/render.ts';
import { visibleWidth } from '../../src/cli/tui/text.ts';
import { makeTheme } from '../../src/cli/tui/theme.ts';

const plain = (rows: readonly string[]): string =>
  rows.map((row) => stripVTControlCharacters(row)).join('\n');

const state = (overrides: Partial<ScreenState> = {}): ScreenState => ({
  width: 100,
  height: 30,
  mode: 'fullscreen',
  theme: makeTheme('truecolor', true),
  version: '0.1.0',
  cwd: '~/code/freecode',
  branch: 'main',
  providers: ['NVIDIA NIM', 'OpenCode Zen'],
  tokens: 0,
  cost: '$0.00 saved',
  route: 'Auto route',
  pick: 'NVIDIA NIM, Kimi K3.1 Pro',
  entries: [],
  recent: [],
  input: { buffer: '', cursor: 0 },
  scrollOffset: 0,
  activity: null,
  hint: null,
  picker: null,
  ...overrides,
});

test('history traverses multi-line entries, restores the draft, and moves through draft lines', () => {
  let history = rememberHistory(emptyHistory, 'first task');
  history = rememberHistory(history, 'multi line A\nmulti line B');
  const draft = { buffer: 'draft', cursor: 5 };
  let step = promptHistory(history, draft, 'up');
  history = step.state;
  assert.equal(step.edit.buffer, 'multi line A\nmulti line B');
  assert.equal(history.index, 1);
  assert.deepEqual(history.draft, draft);
  step = promptHistory(history, step.edit, 'up');
  history = step.state;
  assert.equal(step.edit.buffer, 'first task');
  assert.equal(history.index, 0);
  step = promptHistory(history, step.edit, 'down');
  history = step.state;
  assert.equal(step.edit.buffer, 'multi line A\nmulti line B');
  step = promptHistory(history, step.edit, 'down');
  history = step.state;
  assert.equal(step.edit.buffer, 'draft');
  assert.equal(step.edit.cursor, 5);
  assert.equal(history.index, null);

  const eight = Array.from({ length: 8 }, (_, index) => `line${index + 1}`).join('\n');
  const edit = setBuffer(eight);
  let moved = edit;
  for (let stepIndex = 0; stepIndex < 7; stepIndex += 1) {
    const next = moveCursorLine(moved, -1);
    assert.ok(next !== null);
    moved = next;
  }
  assert.equal(lineStart(eight, moved.cursor), 0);
  assert.equal(moveCursorLine(moved, -1), null);
  const fromTop = promptHistory(rememberHistory(emptyHistory, 'previous'), moved, 'up');
  assert.equal(fromTop.edit.buffer, 'previous');
  const back = promptHistory(fromTop.state, fromTop.edit, 'down');
  assert.equal(back.edit.buffer, eight);
  assert.equal(lineStart(eight, back.edit.cursor), 0);
});

test('multi-line draft cursor moves up and down with column clamping', () => {
  const edit = { buffer: 'abcdef\nxy\n12345678', cursor: 1 };
  const down = moveCursorLine(edit, 1);
  assert.equal(down?.cursor, 8);
  const downAgain = down === null ? null : moveCursorLine(down, 1);
  assert.equal(downAgain?.cursor, 11);
  assert.equal(downAgain === null ? null : moveCursorLine(downAgain, 1), null);
  const last = { buffer: 'abcdef\nxy\n12345678', cursor: 17 };
  const up = moveCursorLine(last, -1);
  assert.equal(up?.cursor, 9);
  const upAgain = up === null ? null : moveCursorLine(up, -1);
  assert.equal(upAgain?.cursor, 2);
});

test('End returns to the bottom with a draft and keeps the draft text', () => {
  const draft = { buffer: 'one\ntwo', cursor: 0 };
  const result = applyEndKey(draft, 24);
  assert.equal(result.scrollOffset, 0);
  assert.equal(result.edit.buffer, 'one\ntwo');
  assert.equal(result.edit.cursor, 3);
});

test('resizing while scrolled keeps the same transcript entry at the top', () => {
  const entries: Entry[] = Array.from({ length: 80 }, (_, index) => ({
    kind: 'assistant' as const,
    text: `Line ${index + 1}: lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor`,
  }));
  const at100 = state({ width: 100, height: 30, entries, scrollOffset: 0 });
  const baseScreen = renderScreen(at100);
  const layout100 = screenTranscriptLayout(
    entries,
    transcriptWidth('fullscreen', 100),
    'fullscreen',
    at100.pick,
    'summary',
  );
  const topEntry = 47;
  const topIndex = layout100.origins.indexOf(topEntry);
  assert.ok(topIndex > 0);
  const scrollOffset = layout100.lines.length - baseScreen.viewport - topIndex;
  const scrolled = renderScreen({ ...at100, scrollOffset });
  assert.match(plain(scrolled.rows), /Line 48:/u);
  const resized = renderScreen({
    ...at100,
    width: 60,
    height: 24,
    scrollOffset,
    anchorEntry: topEntry,
  });
  const text = plain(resized.rows);
  assert.match(text, /Line 48:/u);
  assert.doesNotMatch(text, /Line 47:/u);
  const line48 = resized.rows.findIndex((row) =>
    stripVTControlCharacters(row).includes('Line 48:'),
  );
  assert.ok(line48 > 0);
  assert.equal(
    stripVTControlCharacters(resized.rows[line48] ?? '')
      .trimStart()
      .startsWith('Line 48:'),
    true,
  );
});

test('Home clamps the scroll label on the first render', () => {
  const entries: Entry[] = Array.from({ length: 60 }, (_, index) => ({
    kind: 'assistant' as const,
    text: `line ${index + 1}`,
  }));
  for (const mode of ['fullscreen', 'tty'] as const) {
    const screen = renderScreen(
      state({
        mode,
        width: 100,
        height: 20,
        entries,
        scrollOffset: Number.MAX_SAFE_INTEGER,
      }),
    );
    assert.equal(screen.scrollOffset, screen.maxScroll);
    const text = plain(screen.rows);
    assert.doesNotMatch(text, /9007199254740991/u);
    assert.match(text, new RegExp(`↑ ${screen.maxScroll} lines`, 'u'));
  }
});

test('fullscreen lane headers follow the lane of each turn across a handoff', () => {
  const zen = 'OpenCode Zen, DeepSeek V4.1 Flash';
  const nim = 'NVIDIA NIM, Kimi K3.1 Pro';
  const entries: Entry[] = [
    { kind: 'user', text: 'run scenario handoff' },
    { kind: 'thought', text: 'First lane attempting task.', lane: zen },
    { kind: 'tool', text: 'read src/a.ts', lane: zen },
    { kind: 'assistant', text: 'Partial work from first lane.', lane: zen },
    { kind: 'receipt', text: 'turn · 0 req · 1 tools · 0 in / 0 out · 0s', lane: zen },
    { kind: 'warn', text: `${zen} · spent: Insufficient Balance`, lane: zen },
    { kind: 'dim', text: 'marked zen-free spent' },
    { kind: 'notice', text: `↪ handoff ${zen} → ${nim} (2 KB packet)` },
    { kind: 'thought', text: 'Second lane continuing.', lane: nim },
    { kind: 'assistant', text: 'Second lane succeeded.', lane: nim },
    { kind: 'receipt', text: 'turn · 1 req · 0 tools · 520 in / 40 out · 0s', lane: nim },
  ];
  const screen = renderScreen(state({ width: 100, height: 60, pick: nim, entries }));
  const rows = plain(screen.rows).split('\n');
  const zenHeader = rows.findIndex((row) => row.includes('▐▪▪▌ OpenCode Zen'));
  const partial = rows.findIndex((row) => row.includes('Partial work from first lane.'));
  const nimHeader = rows.findIndex((row) => row.includes('▐▪▪▌ NVIDIA NIM'));
  const second = rows.findIndex((row) => row.includes('Second lane succeeded.'));
  assert.ok(zenHeader > 0);
  assert.ok(zenHeader < partial);
  assert.ok(partial < nimHeader);
  assert.ok(nimHeader < second);
  assert.equal(rows.filter((row) => row.includes('▐▪▪▌ OpenCode Zen')).length, 1);
  assert.equal(rows.filter((row) => row.includes('▐▪▪▌ NVIDIA NIM')).length, 1);
});

const reportContext = (): { readonly context: Context; readonly close: () => void } => {
  const root = mkdtempSync(join(tmpdir(), 'freecode-report-'));
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    HOME: root,
    XDG_CONFIG_HOME: join(root, 'config'),
    XDG_DATA_HOME: join(root, 'data'),
    FREECODE_NOW: '2026-12-15T10:00:00Z',
  };
  const opened = openContext(createUi(process.stdout, process.stderr, env), env);
  assert.ok(opened.ok, opened.ok ? '' : opened.error);
  const base = opened.value;
  const readinessMap: Record<string, LaneReadiness> = {};
  for (const lane of base.catalog.lanes.lanes) {
    readinessMap[lane.id] =
      lane.id === 'nim-kimi'
        ? { ready: false, why: 'opencode is not installed (run: freecode setup)' }
        : { ready: true, why: 'ready' };
  }
  const readiness = (): Readonly<Record<string, LaneReadiness>> => readinessMap;
  const context: Context = {
    ...base,
    readiness,
    world: (at = base.now()) =>
      worldFrom({
        store: base.store,
        lanes: base.catalog.lanes,
        models: base.catalog.models.models,
        scores: base.catalog.scores,
        readiness: (laneId) => readiness()[laneId] ?? { ready: false, why: 'unknown lane' },
        now: at,
      }),
  };
  return {
    context,
    close: () => {
      base.store.close();
      rmSync(root, { recursive: true, force: true });
    },
  };
};

const rawLines = (entries: readonly Entry[]): string[] =>
  entries.filter((entry) => entry.kind === 'raw').map((entry) => entry.text);

const joinedText = (lines: readonly string[]): string =>
  lines.join(' ').replace(/\s+/gu, ' ').trim();

test('TUI reports fit and keep key columns at 80, 100, and 120 column widths', () => {
  const { context, close } = reportContext();
  try {
    for (const width of [74, 94, 114]) {
      const status = rawLines(statusReport(context, context.policy, '/repo', width));
      const tiers = rawLines(tiersReport(context, context.policy, width));
      const route = rawLines(routeReport(context, context.policy, '', width));
      const lanes = rawLines(lanesReport(context, width));
      const models = rawLines(modelsReport(context, '', width));
      const model = rawLines(modelsReport(context, 'claude-sonnet-5.5', width));
      for (const group of [status, tiers, route, lanes, models, model]) {
        for (const line of group) {
          assert.ok(visibleWidth(line) <= width, `${width}: ${line}`);
        }
      }
      assert.match(joinedText(lanes), /kimi-k3\.1-pro · opencode · plan,execute,review/u);
      assert.match(joinedText(lanes), /opencode is not installed \(run: freecode setup\)/u);
      assert.match(joinedText(status), /opencode is not installed \(run: freecode setup\)/u);
      assert.match(joinedText(status), /H 1\.00/u);
      assert.match(joinedText(tiers), /bonus 100/u);
      assert.match(joinedText(tiers), /score \d/u);
      assert.match(joinedText(tiers), /opencode is not installed \(run: freecode setup\)/u);
      assert.match(joinedText(route), /◀ chosen/u);
      assert.match(joinedText(route), /opencode is not installed \(run: freecode setup\)/u);
      assert.match(joinedText(models), /deepseek-v4\.1-flash/u);
      assert.match(joinedText(models), /routable/u);
      assert.match(joinedText(model), /Copilot Free auto routing is unverified\./u);
    }
  } finally {
    close();
  }
});

test('the file picker opens only at token boundaries and preserves the buffer on cancel', () => {
  assert.equal(atPathTokenStart(setBuffer('email foo')), false);
  assert.equal(atPathTokenStart(setBuffer('email ')), true);
  assert.equal(atPathTokenStart({ buffer: '@name', cursor: 0 }), true);
  assert.equal(atPathTokenStart(setBuffer('first\n')), true);
  assert.equal(atPathTokenStart({ buffer: 'foo bar', cursor: 4 }), true);

  const anchor = { buffer: 'check this', cursor: 6 };
  const chosen = filePickerChoice(anchor, 'package.json');
  assert.equal(chosen.buffer, 'check @package.json this');
  assert.equal(chosen.cursor, 20);
  const canceled = filePickerCancel({ buffer: 'check ', cursor: 6 }, 'bar');
  assert.equal(canceled.buffer, 'check @bar');
  assert.equal(canceled.cursor, 10);
  assert.deepEqual(filePickerCancel(anchor, ''), anchor);
});

test('Alt-prefixed keys are ignored instead of becoming Escape plus text', () => {
  const parser = createKeyParser();
  assert.deepEqual(parser.feed('\x1bf'), []);
  assert.deepEqual(parser.feed('\x1b\x7f'), []);
  assert.deepEqual(parser.feed('\x1bé'), []);
  assert.deepEqual(parser.feed('a\x1bfb'), [
    { kind: 'char', char: 'a' },
    { kind: 'char', char: 'b' },
  ]);
  assert.deepEqual(parser.feed('\x1b'), [{ kind: 'key', name: 'escape' }]);
});

test('the chat header shows New session once when no user message exists', () => {
  const screen = renderScreen(
    state({
      width: 100,
      height: 30,
      entries: [{ kind: 'heading', text: 'help' }],
      input: { buffer: '', cursor: 0 },
    }),
  );
  const headerRow = plain(screen.rows)
    .split('\n')
    .find((row) => row.includes('New session'));
  assert.ok(headerRow !== undefined);
  assert.equal(headerRow.match(/New session/gu)?.length, 1);
});

test('home expands ~ paths', () => {
  assert.equal(expandHomePath('~', '/home/me'), '/home/me');
  assert.equal(expandHomePath('~/code/app', '/home/me'), '/home/me/code/app');
  assert.equal(expandHomePath('~other', '/home/me'), '~other');
  assert.equal(expandHomePath('relative', '/home/me'), 'relative');
  assert.equal(expandHomePath('~', ''), '~');
});

test('stopping a turn shows a stopping state immediately', () => {
  const screen = renderScreen(
    state({
      width: 80,
      height: 24,
      entries: [{ kind: 'user', text: 'hang' }],
      activity: {
        spinner: '⠋',
        label: 'OpenCode Zen, DeepSeek V4.1 Flash',
        seconds: 1,
        stopping: true,
      },
    }),
  );
  const text = plain(screen.rows);
  assert.match(text, /■ Stopping · killing process · 1s/u);
  assert.doesNotMatch(text, /Working ·/u);
  for (const row of screen.rows) assert.ok(visibleWidth(row) <= 80);
});

test('aborting a SIGTERM-ignoring child force kills it promptly', async () => {
  const controller = new AbortController();
  const started = performance.now();
  const result = await runProcess({
    command: process.execPath,
    args: [
      '-e',
      'process.on("SIGTERM", () => {}); process.stdout.write("ready\\n"); setInterval(() => {}, 1000);',
    ],
    cwd: process.cwd(),
    timeoutMs: 10_000,
    signal: controller.signal,
    onLine: (line) => {
      if (line.includes('ready')) controller.abort();
    },
  });
  const elapsed = performance.now() - started;
  assert.equal(result.aborted, true);
  assert.ok(elapsed < 2500, `force kill took ${elapsed}ms`);
});

test('the running hint clears when a turn ends while other hints stay', () => {
  const runningHint = 'a turn is running · esc to stop';
  assert.equal(clearTurnHint(runningHint, runningHint), null);
  assert.equal(clearTurnHint('input cleared', runningHint), 'input cleared');
  assert.equal(clearTurnHint(null, runningHint), null);
});

test('fullscreen home shows a setup call to action with zero providers', () => {
  const zero = renderScreen(state({ width: 100, height: 30, providers: [] }));
  assert.match(plain(zero.rows), /No providers ready\. Run freecode setup\./u);
  for (const row of zero.rows) assert.ok(visibleWidth(row) <= 100);
  const ready = renderScreen(state({ width: 100, height: 30 }));
  assert.doesNotMatch(plain(ready.rows), /No providers ready\. Run freecode setup\./u);
});

test('TTY transcript groups activity and respects thinking modes', () => {
  const entries: Entry[] = [
    { kind: 'user', text: 'fix the parser' },
    { kind: 'thought', text: 'I should inspect the parser.' },
    { kind: 'tool', text: 'shell git status' },
    { kind: 'assistant', text: 'The parser is fixed.' },
  ];
  const text = (thinking: 'summary' | 'hidden' | 'expanded'): string =>
    screenTranscriptLayout(entries, 80, 'tty', null, thinking)
      .lines.map((line) => line.map((part) => part.text).join(''))
      .join('\n');
  const grouped = text('summary');
  assert.match(grouped, /\+ 1 command, 1 thought/u);
  assert.doesNotMatch(grouped, /shell git status/u);
  assert.doesNotMatch(grouped, /I should inspect/u);
  assert.match(grouped, /The parser is fixed\./u);
  const hidden = text('hidden');
  assert.match(hidden, /\+ 1 command/u);
  assert.doesNotMatch(hidden, /thought/u);
  const expanded = text('expanded');
  assert.match(expanded, /- 1 command, 1 thought/u);
  assert.match(expanded, /I should inspect the parser\./u);
  assert.match(expanded, /shell git status/u);
});
