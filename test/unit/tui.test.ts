import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { stripVTControlCharacters } from 'node:util';
import { gitBranch } from '../../src/cli/git-branch.ts';
import { activitySummary } from '../../src/cli/tui/activity.ts';
import { relativeTime, savedLabel, shortenPath } from '../../src/cli/tui/format.ts';
import {
  backspace,
  deleteForward,
  emptyEdit,
  insertText,
  killToLineEnd,
  killToLineStart,
  killWordBackward,
  moveEnd,
  moveHome,
  moveLeft,
  setBuffer,
} from '../../src/cli/tui/input.ts';
import { createKeyParser } from '../../src/cli/tui/keys.ts';
import { lineWidth, plainRow } from '../../src/cli/tui/line.ts';
import { heroArt, ROBOT, robotIcon } from '../../src/cli/tui/pixel.ts';
import {
  erasePicker,
  movePicker,
  openPicker,
  pickerView,
  selected,
  typePicker,
} from '../../src/cli/tui/picker.ts';
import {
  PLACEHOLDER,
  renderScreen,
  type Entry,
  type Mode,
  type ScreenState,
} from '../../src/cli/tui/render.ts';
import {
  charWidth,
  truncatePlain,
  truncateStart,
  visibleWidth,
  wrapPlain,
} from '../../src/cli/tui/text.ts';
import { detectDepth, makeTheme, type Depth } from '../../src/cli/tui/theme.ts';
import { transcriptLines } from '../../src/cli/tui/transcript.ts';
import { helpReport } from '../../src/cli/commands/tui-reports.ts';

const ESC = '\u001b';
const EYE_TRUECOLOR = `${ESC}[38;2;150;242;192m`;
const STYLE_ONLY = ['[0m', '[1m', '[3m', '[7m'];
const plain = (rows: readonly string[]): string =>
  rows.map((row) => stripVTControlCharacters(row)).join('\n');
const sequences = (text: string): string[] => text.split(ESC).slice(1);

const state = (overrides: Partial<ScreenState> = {}): ScreenState => ({
  width: 80,
  height: 24,
  mode: 'fullscreen',
  theme: makeTheme('truecolor', true),
  version: '0.1.0',
  cwd: '~/code/freecode',
  branch: 'main',
  providers: ['NVIDIA NIM', 'OpenCode Zen', 'Gemini API'],
  tokens: 12_345,
  cost: '$0.00 saved',
  route: 'Auto route',
  pick: 'NVIDIA NIM, Kimi K3.1 Pro',
  entries: [],
  recent: [
    { title: 'fix the parser test', when: '5m ago' },
    { title: 'add a status command', when: 'Yesterday' },
  ],
  input: { buffer: '', cursor: 0 },
  scrollOffset: 0,
  activity: null,
  hint: null,
  picker: null,
  ...overrides,
});

const CHAT: Entry[] = [
  { kind: 'user', text: 'fix the failing parser test' },
  { kind: 'notice', text: '⇄ NVIDIA NIM, Kimi K3.1 Pro · V 180.2' },
  { kind: 'thought', text: 'The parser drops the trailing token.' },
  { kind: 'tool', text: 'read src/parser.ts' },
  { kind: 'tool', text: 'edit src/parser.ts' },
  { kind: 'assistant', text: 'Fixed the off-by-one in the tokenizer.' },
  { kind: 'receipt', text: 'turn · 2 req · 2 tools · 1,200 in / 300 out · 4s' },
  { kind: 'success', text: 'done on NVIDIA NIM, Kimi K3.1 Pro' },
];

test('input editing handles insert, newline, cursor movement, and deletion', () => {
  let edit = insertText(emptyEdit, 'hello world');
  assert.equal(edit.buffer, 'hello world');
  assert.equal(edit.cursor, 11);
  edit = moveLeft(moveLeft(moveLeft(moveLeft(moveLeft(edit)))));
  edit = insertText(edit, 'brave ');
  assert.equal(edit.buffer, 'hello brave world');
  edit = moveEnd(edit);
  edit = insertText(edit, '\nnext');
  assert.equal(edit.buffer, 'hello brave world\nnext');
  edit = moveHome(edit);
  assert.equal(edit.cursor, 18);
  edit = moveEnd(edit);
  assert.equal(edit.cursor, 22);
  edit = backspace(edit);
  assert.equal(edit.buffer, 'hello brave world\nnex');
  edit = moveLeft(edit);
  edit = deleteForward(edit);
  assert.equal(edit.buffer, 'hello brave world\nne');
});

test('input editing handles line kills, word kills, and control characters', () => {
  let edit = setBuffer('one two three');
  edit = killWordBackward(edit);
  assert.equal(edit.buffer, 'one two ');
  edit = insertText(edit, 'four');
  edit = killToLineStart(edit);
  assert.equal(edit.buffer, '');
  edit = setBuffer('abc\ndef');
  edit = moveHome(edit);
  edit = killToLineEnd(edit);
  assert.equal(edit.buffer, 'abc\n');
  edit = setBuffer('clean\u0007text');
  assert.equal(edit.buffer, 'cleantext');
  edit = setBuffer('tab\there\r\nnext');
  assert.equal(edit.buffer, 'tab  here\nnext');
});

test('text helpers measure wide characters and wrap by display width', () => {
  const lines = wrapPlain('the quick brown fox jumps over the lazy dog', 12);
  assert.ok(lines.every((line) => visibleWidth(line) <= 12));
  assert.deepEqual(wrapPlain('short', 12), ['short']);
  assert.deepEqual(wrapPlain('abcdefghijklmnop', 5), ['abcde', 'fghij', 'klmno', 'p']);
  assert.deepEqual(wrapPlain('a\n\nb', 10), ['a', '', 'b']);
  assert.equal(truncatePlain('a long line that clips', 8), 'a long …');
  assert.equal(visibleWidth('\x1b[38;2;1;2;3mhello\x1b[39m'), 5);
  assert.equal(visibleWidth('漢字'), 4);
  assert.ok(wrapPlain('漢字漢字漢字', 5).every((line) => visibleWidth(line) <= 5));
});

test('emoji and grapheme widths match terminal cells', () => {
  assert.equal(charWidth('❤️'), 2);
  assert.equal(charWidth('❤'), 1);
  assert.equal(charWidth('❤\uFE0E'), 1);
  assert.equal(charWidth('👨‍👩‍👧‍👦'), 2);
  assert.equal(charWidth('👍🏽'), 2);
  assert.equal(charWidth('🇳🇬'), 2);
  assert.equal(charWidth('1️⃣'), 2);
  assert.equal(charWidth('🏳️‍🌈'), 2);
  assert.equal(charWidth('e\u0301'), 1);
  assert.equal(charWidth('漢'), 2);
  assert.equal(charWidth('A'), 1);
  assert.equal(visibleWidth(`HEARTS: ${'❤️'.repeat(40)}`), 88);
  assert.equal(visibleWidth(`FAMILY: ${'👨‍👩‍👧‍👦'.repeat(8)}`), 24);
  assert.equal(visibleWidth(`SKIN: ${'👍🏽'.repeat(25)}`), 56);
});

test('wrapping and truncating stay inside the column for mixed graphemes', () => {
  const samples = [
    `HEARTS: ${'❤️'.repeat(40)}`,
    `FAMILY: ${'👨‍👩‍👧‍👦'.repeat(8)}`,
    `SKIN: ${'👍🏽'.repeat(25)}`,
    'Wide: 漢字かなカナ한국어 1234567890',
    'Emoji: 👨‍👩‍👧‍👦 👍🏽 ❤️ 🇳🇬 🏳️‍🌈 1️⃣',
    'Combining: e\u0301 a\u0308 n\u0303',
    'HEARTS: ❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️❤️',
  ];
  for (const sample of samples) {
    for (const width of [1, 2, 3, 4, 5, 7, 10, 15, 40, 80]) {
      const lines = wrapPlain(sample, width);
      assert.ok(
        lines.every((line) => visibleWidth(line) <= width),
        `wrap ${JSON.stringify(sample)} at ${width}`,
      );
      for (let limit = 0; limit <= 20; limit += 1) {
        assert.ok(
          visibleWidth(truncatePlain(sample, limit)) <= Math.max(1, limit) || limit === 0,
          `truncate ${limit}`,
        );
        assert.ok(
          visibleWidth(truncateStart(sample, limit)) <= Math.max(1, limit) || limit === 0,
          `truncateStart ${limit}`,
        );
      }
    }
  }
  assert.equal(truncateStart('abcd❤️👨‍👩‍👧‍👦', 6), '…d❤️👨‍👩‍👧‍👦');
});

test('transcript lines stay inside the column for every entry kind', () => {
  const lines = transcriptLines([...CHAT, { kind: 'raw', text: '0123456789'.repeat(20) }], 40);
  assert.ok(lines.length >= CHAT.length);
  assert.ok(lines.every((line) => lineWidth(line) <= 40));
  const text = lines.map((line) => line.map((part) => part.text).join('')).join('\n');
  assert.match(text, /├ read/u);
  assert.match(text, /└ edit/u);
  assert.match(text, /┊ The parser/u);
  assert.match(text, /◷ turn/u);
});

const WIDTHS = [60, 80, 120];
const MODES: readonly Mode[] = ['fullscreen', 'tty'];

for (const width of WIDTHS) {
  for (const mode of MODES) {
    test(`a ${mode} screen fills exactly ${width} columns on home and in a chat`, () => {
      for (const entries of [[], CHAT]) {
        const screen = renderScreen(state({ width, height: 30, mode, entries }));
        assert.equal(screen.rows.length, 30);
        for (const row of screen.rows) assert.equal(visibleWidth(row), width);
        assert.ok(screen.cursor.row >= 0 && screen.cursor.row < 30);
        assert.ok(screen.cursor.col >= 0 && screen.cursor.col < width);
      }
    });
  }
}

test('the screen stays in bounds on a tiny terminal', () => {
  for (const mode of MODES) {
    const screen = renderScreen(state({ width: 10, height: 3, mode, entries: CHAT }));
    assert.equal(screen.rows.length, 3);
    for (const row of screen.rows) assert.equal(visibleWidth(row), 10);
    assert.ok(screen.cursor.row >= 0 && screen.cursor.row < 3);
    assert.ok(screen.cursor.col >= 0 && screen.cursor.col < 10);
  }
});

const NARROW_WIDTHS = [10, 15, 20, 30, 40] as const;
const TINY_HEIGHTS = [4, 6, 8, 10, 12, 14, 16] as const;

for (const mode of MODES) {
  for (const depth of ['truecolor', 'none'] as const) {
    test(`narrow and tiny ${mode} screens stay inside the terminal with ${depth} color`, () => {
      for (const width of NARROW_WIDTHS) {
        for (const height of TINY_HEIGHTS) {
          for (const entries of [[], CHAT]) {
            const screen = renderScreen(
              state({
                width,
                height,
                mode,
                theme: makeTheme(depth, mode === 'fullscreen'),
                entries,
              }),
            );
            assert.equal(screen.rows.length, height, `${width}x${height} rows`);
            for (const row of screen.rows) {
              assert.ok(
                visibleWidth(row) <= width,
                `${mode} ${width}x${height} row width ${visibleWidth(row)}`,
              );
            }
            assert.ok(screen.cursor.row >= 0 && screen.cursor.row < height);
            assert.ok(screen.cursor.col >= 0 && screen.cursor.col < width);
            const text = plain(screen.rows);
            assert.match(text, /❯/u, `${mode} ${width}x${height} input`);
            if (entries.length > 0) {
              assert.ok(screen.viewport > 0, `${mode} ${width}x${height} transcript`);
            }
            if (depth === 'none') {
              const unexpected = sequences(screen.rows.join('')).filter(
                (sequence) => !STYLE_ONLY.some((style) => sequence.startsWith(style)),
              );
              assert.deepEqual(unexpected, []);
            }
          }
        }
      }
    });
  }
}

test('small chat screens keep the answer and composer visible', () => {
  const entries: Entry[] = [
    { kind: 'user', text: 'task' },
    { kind: 'assistant', text: 'Answer stays visible.' },
  ];
  for (const mode of MODES) {
    for (const width of [40, 80]) {
      for (const height of [10, 12, 14, 16]) {
        const screen = renderScreen(state({ width, height, mode, entries }));
        const text = plain(screen.rows);
        assert.match(text, /Answer stays visible/u, `${mode} ${width}x${height}`);
        assert.match(text, /❯/u, `${mode} ${width}x${height} composer`);
        assert.ok(screen.viewport > 0);
      }
    }
  }
});

test('emoji and wide transcript rows never exceed the column', () => {
  const entries: Entry[] = [
    { kind: 'assistant', text: `HEARTS: ${'❤️'.repeat(40)}` },
    { kind: 'assistant', text: `FAMILY: ${'👨‍👩‍👧‍👦'.repeat(8)}` },
    { kind: 'assistant', text: `SKIN: ${'👍🏽'.repeat(25)}` },
    { kind: 'user', text: 'Wide 漢字 😀 ❤️ 👍🏽 🇳🇬 🏳️‍🌈 1️⃣ e\u0301' },
  ];
  for (const mode of MODES) {
    for (const width of [10, 15, 20, 30, 40, 60, 80]) {
      for (const depth of ['truecolor', 'none'] as const) {
        const screen = renderScreen(
          state({
            width,
            height: 24,
            mode,
            theme: makeTheme(depth, mode === 'fullscreen'),
            entries,
          }),
        );
        assert.equal(screen.rows.length, 24);
        for (const row of screen.rows) {
          assert.ok(
            visibleWidth(row) <= width,
            `${mode} ${width} ${depth} row width ${visibleWidth(row)}`,
          );
        }
        assert.ok(screen.cursor.col >= 0 && screen.cursor.col < width);
      }
    }
  }
});

test('every robot has eyes: hero art, compact robot, and header icon', () => {
  assert.ok(ROBOT.some((row) => row.includes('oo')));
  assert.ok(heroArt().some((row) => row.includes('oo')));
  assert.ok(robotIcon().some((part) => part.text === '▪▪'));
  const hero = renderScreen(state({ width: 80, height: 30 }));
  assert.ok(
    hero.rows.some((row) => row.includes(EYE_TRUECOLOR)),
    'hero eyes',
  );
  const mini = renderScreen(state({ width: 60, height: 30 }));
  assert.ok(
    mini.rows.some((row) => row.includes(EYE_TRUECOLOR)),
    'compact robot eyes',
  );
  for (const mode of MODES) {
    const top = plain(renderScreen(state({ mode })).rows.slice(0, 1));
    assert.match(top, /▐▪▪▌ freecode/u, `${mode} header icon eyes`);
  }
});

test('the hero has the wordmark and tagline at 80 columns and none in TTY mode', () => {
  const home = plain(renderScreen(state({ width: 80, height: 30 })).rows);
  assert.match(home, /One CLI\. Multiple agents\. Free forever\./u);
  assert.match(home, /▀/u);
  const tty = plain(renderScreen(state({ width: 80, height: 30, mode: 'tty' })).rows);
  assert.doesNotMatch(tty, /One CLI/u);
  assert.doesNotMatch(tty, /Recent sessions/u);
  assert.doesNotMatch(tty, /NVIDIA NIM {2}· {2}OpenCode Zen/u);
});

test('the bars show the mode toggle, the stats with $0.00 cost, and key chips', () => {
  const screen = plain(renderScreen(state({ width: 120 })).rows);
  assert.match(screen, /Fullscreen/u);
  assert.match(screen, /TTY/u);
  assert.match(screen, /F2/u);
  assert.match(screen, /● 3 providers │ 12,345 tokens │ \$0\.00 saved/u);
  assert.match(screen, /tab.*mode.*ctrl\+r.*sessions.*ctrl\+k.*commands.*\?.*help/u);
  assert.match(screen, /~\/code\/freecode/u);
  assert.match(screen, /⎇ main/u);
  assert.match(screen, /⚒ Build/u);
  assert.match(screen, /⇄ Auto route ⌄/u);
});

test('the placeholder shows on home only and hides while typing', () => {
  assert.match(plain(renderScreen(state()).rows), new RegExp(PLACEHOLDER.slice(0, 12), 'u'));
  const typing = renderScreen(state({ input: { buffer: 'fix it', cursor: 6 } }));
  assert.doesNotMatch(plain(typing.rows), /Ask anything/u);
  const chat = renderScreen(state({ entries: CHAT }));
  assert.doesNotMatch(plain(chat.rows), /Ask anything/u);
  assert.match(plain(chat.rows), /Send a follow-up/u);
});

test('chat view shows the session header, assistant header, and top aligned messages', () => {
  const rows = plain(
    renderScreen(
      state({ width: 100, height: 30, pick: 'OpenCode Zen, DeepSeek V4.1 Flash', entries: CHAT }),
    ).rows,
  );
  assert.match(rows, /← New session\s+fix the failing parser test/u);
  assert.match(rows, /▐▪▪▌ OpenCode Zen\s+Build · DeepSeek V4\.1 Flash/u);
  assert.match(rows, /❯ fix the failing parser test/u);
  const lines = rows.split('\n');
  const userLine = lines.findIndex(
    (line) => line.includes('fix the failing parser test') && line.includes('❯'),
  );
  const footerLine = lines.findIndex((line) => line.includes('providers │'));
  assert.ok(userLine > 0 && userLine < 10, `user message is near the top, at ${userLine}`);
  assert.ok(footerLine > 20);
});

const ACTIVE = { spinner: '⠙', label: 'OpenCode Zen, DeepSeek V4.1 Flash', seconds: 12 };

const ACTIVITY_CHAT: Entry[] = [
  { kind: 'user', text: 'how are you today?' },
  { kind: 'thought', text: 'Let me inspect the repository first.' },
  { kind: 'tool', text: 'shell ls -la' },
  { kind: 'tool', text: 'shell git status' },
  { kind: 'error', text: 'tool shell failed: exit 1' },
  { kind: 'thought', text: 'Second reasoning note.' },
  { kind: 'tool', text: 'read src/app.ts' },
  { kind: 'assistant', text: 'I will fix the parser.' },
  { kind: 'warn', text: 'OpenCode Zen · rate: slow down' },
  { kind: 'receipt', text: 'turn · 2 req · 3 tools · 10 in / 5 out · 1s' },
];

test('activity summaries count commands, edits, thoughts, reads, and tools', () => {
  assert.equal(
    activitySummary([
      { kind: 'thought', text: 'plan' },
      { kind: 'tool', text: 'shell ls' },
    ]),
    '1 command, 1 thought',
  );
  assert.equal(
    activitySummary([
      { kind: 'tool', text: 'read a' },
      { kind: 'tool', text: 'edit b' },
      { kind: 'tool', text: 'mystery x' },
      { kind: 'tool', text: 'bash pwd' },
      { kind: 'tool', text: 'shell echo' },
    ]),
    '2 commands, 1 edit, 1 read, 1 tool',
  );
  assert.equal(
    activitySummary([
      { kind: 'thought', text: '  ' },
      { kind: 'tool', text: 'unknown' },
    ]),
    '1 tool',
  );
});

test('fullscreen chat groups tools and thoughts while keeping errors and prose visible', () => {
  const rows = plain(renderScreen(state({ width: 100, height: 30, entries: ACTIVITY_CHAT })).rows);
  assert.match(rows, /\+ 2 commands, 1 thought/u);
  assert.match(rows, /\+ 1 thought, 1 read/u);
  assert.doesNotMatch(rows, /Let me inspect the repository first/u);
  assert.doesNotMatch(rows, /Second reasoning note/u);
  assert.doesNotMatch(rows, /ls -la/u);
  assert.match(rows, /✕ tool shell failed: exit 1/u);
  assert.match(rows, /! OpenCode Zen · rate: slow down/u);
  assert.match(rows, /I will fix the parser\./u);
  assert.match(rows, /◷ turn · 2 req · 3 tools/u);
  const lines = rows.split('\n');
  const summary = lines.findIndex((line) => line.includes('+ 2 commands, 1 thought'));
  const error = lines.findIndex((line) => line.includes('✕ tool shell failed'));
  assert.ok(summary > 0 && error > summary, 'the error stays visible below the summary');
  const second = lines.findIndex((line) => line.includes('+ 1 thought, 1 read'));
  const prose = lines.findIndex((line) => line.includes('I will fix the parser.'));
  assert.equal(prose, second + 1, 'assistant text hugs its activity summary');
});

test('assistant text and activity summaries stay adjacent in both orders', () => {
  const entries: Entry[] = [
    { kind: 'user', text: 'inspect the repo' },
    { kind: 'assistant', text: 'Let me check.' },
    { kind: 'thought', text: 'I should list files.' },
    { kind: 'tool', text: 'shell ls' },
    { kind: 'assistant', text: 'All done.' },
  ];
  const lines = plain(renderScreen(state({ width: 100, height: 30, entries })).rows).split('\n');
  const first = lines.findIndex((line) => line.includes('Let me check.'));
  const summary = lines.findIndex((line) => line.includes('+ 1 command, 1 thought'));
  const last = lines.findIndex((line) => line.includes('All done.'));
  assert.equal(summary, first + 1);
  assert.equal(last, summary + 1);
});

test('a mouse selection renders inverse video over only the selected cells', () => {
  const base = renderScreen(state({ width: 80, height: 24, entries: CHAT }));
  const lines = plain(base.rows).split('\n');
  const target = lines.findIndex((line) => line.includes('Fixed the off-by-one'));
  assert.ok(target > 0);
  const screen = renderScreen(
    state({
      width: 80,
      height: 24,
      entries: CHAT,
      selection: { anchor: { row: target, col: 0 }, focus: { row: target, col: 5 } },
    }),
  );
  assert.equal(plain(screen.rows), plain(base.rows));
  const inverseRows = screen.rows
    .map((row, index) => (row.includes('\x1b[7m') ? index : -1))
    .filter((index) => index >= 0);
  assert.deepEqual(inverseRows, [target]);
});

test('expanded thinking reveals the grouped details and hidden thinking omits thoughts', () => {
  const expanded = plain(
    renderScreen(state({ height: 50, entries: ACTIVITY_CHAT, thinking: 'expanded' })).rows,
  );
  assert.match(expanded, /- 2 commands, 1 thought/u);
  assert.match(expanded, /Let me inspect the repository first/u);
  assert.match(expanded, /shell ls -la/u);
  const hidden = plain(
    renderScreen(state({ height: 50, entries: ACTIVITY_CHAT, thinking: 'hidden' })).rows,
  );
  assert.doesNotMatch(hidden, /Let me inspect the repository first/u);
  assert.doesNotMatch(hidden, /Second reasoning note/u);
  assert.match(hidden, /\+ 2 commands/u);
  assert.match(hidden, /\+ 1 read/u);
  assert.doesNotMatch(hidden, /thought/u);
});

test('the working indicator sits in the bottom bar and costs no extra row', () => {
  const entries: Entry[] = [
    { kind: 'user', text: 'fix it' },
    { kind: 'assistant', text: 'Working on it.' },
  ];
  const screen = renderScreen(
    state({
      width: 80,
      height: 24,
      entries,
      activity: ACTIVE,
      input: { buffer: 'a typed follow-up that should wrap', cursor: 33 },
    }),
  );
  const lines = plain(screen.rows).split('\n');
  assert.equal(lines.length, 24);
  const working = lines.findIndex((line) => line.includes('⠙'));
  assert.equal(working, 23, 'the working line is the bottom bar');
  assert.doesNotMatch(lines[working] ?? '', /❯/u);
  assert.match(lines[working] ?? '', /⠙ Working · DeepSeek V4\.1 Flash · 12s/u);
  assert.ok((lines[working] ?? '').trimEnd().endsWith('stop'));
  assert.equal((lines[working] ?? '').search(/⠙/u), 1);
  assert.doesNotMatch(lines[working] ?? '', /↵/u);
  assert.match(lines[working - 1] ?? '', /─/u, 'the bottom rule sits above it');
  const composer = lines.findLastIndex((line) => line.includes('❯'));
  assert.ok(composer < working);
  const transcript = lines.slice(6, working).join('\n');
  assert.doesNotMatch(transcript, /Working ·/u);
  assert.ok(screen.cursor.col >= 0 && screen.cursor.col < 80);
});

test('TTY mode also puts the working line in the footer', () => {
  const screen = renderScreen(
    state({
      width: 100,
      height: 24,
      mode: 'tty',
      entries: [
        { kind: 'user', text: 'fix it' },
        { kind: 'assistant', text: 'Working on it.' },
      ],
      activity: ACTIVE,
    }),
  );
  const lines = plain(screen.rows).split('\n');
  const working = lines.findIndex((line) => line.includes('⠙'));
  assert.equal(working, 23);
  assert.match(lines[working] ?? '', /Working · DeepSeek V4\.1 Flash · 12s/u);
  assert.ok((lines[working] ?? '').trimEnd().endsWith('stop'));
  const composer = lines.findLastIndex((line) => line.includes('❯'));
  assert.ok(composer < working);
});

for (const width of WIDTHS) {
  for (const depth of ['truecolor', 'none'] as const) {
    test(`the working line fits ${width} columns with ${depth} color`, () => {
      const screen = renderScreen(
        state({
          width,
          height: 26,
          entries: ACTIVITY_CHAT,
          activity: ACTIVE,
          theme: makeTheme(depth, true),
        }),
      );
      assert.equal(screen.rows.length, 26);
      for (const row of screen.rows) assert.equal(visibleWidth(row), width);
      const rows = plain(screen.rows);
      const text = stripVTControlCharacters(screen.rows.at(-1) ?? '');
      assert.match(text, /⠙/u);
      assert.match(text, /DeepSeek V4\.1 Flash/u);
      assert.match(text, /12s/u);
      assert.match(text, /esc/u);
      assert.match(text.trimEnd(), /(stop|\[?esc\]?)$/u);
      assert.doesNotMatch(rows, /Working · Kimi/u);
      if (depth === 'none') {
        const unexpected = sequences(screen.rows.join('')).filter(
          (sequence) => !STYLE_ONLY.some((style) => sequence.startsWith(style)),
        );
        assert.deepEqual(unexpected, []);
      }
    });
  }
}

test('the working line stays in bounds on a narrow terminal', () => {
  const screen = renderScreen(
    state({ width: 20, height: 12, entries: ACTIVITY_CHAT, activity: ACTIVE }),
  );
  assert.equal(screen.rows.length, 12);
  for (const row of screen.rows) assert.equal(visibleWidth(row), 20);
  const text = plain(screen.rows);
  assert.match(text, /⠙/u);
  assert.ok(screen.cursor.row >= 0 && screen.cursor.row < 12);
  assert.ok(screen.cursor.col >= 0 && screen.cursor.col < 20);
});

test('recent sessions show titles with relative times, and a subtle empty state', () => {
  const home = plain(renderScreen(state({ width: 100, height: 40 })).rows);
  assert.match(home, /Recent sessions/u);
  assert.match(home, /View all/u);
  assert.match(home, /fix the parser test +5m ago/u);
  const empty = plain(renderScreen(state({ width: 100, height: 40, recent: [] })).rows);
  assert.match(empty, /No sessions yet/u);
});

test('NO_COLOR and TERM=dumb render with no color codes', () => {
  assert.equal(detectDepth({ NO_COLOR: '1', COLORTERM: 'truecolor' }), 'none');
  assert.equal(detectDepth({ TERM: 'dumb' }), 'none');
  assert.equal(detectDepth({ NO_COLOR: '', COLORTERM: 'truecolor' }), 'truecolor');
  assert.equal(detectDepth({ TERM: 'xterm-256color' }), 'ansi256');
  assert.equal(detectDepth({ TERM: 'xterm' }), 'ansi16');
  for (const mode of MODES) {
    const theme = makeTheme('none', mode === 'fullscreen');
    const screen = renderScreen(state({ mode, theme, entries: CHAT }));
    const unexpected = sequences(screen.rows.join('')).filter(
      (sequence) => !STYLE_ONLY.some((style) => sequence.startsWith(style)),
    );
    assert.deepEqual(unexpected, []);
  }
});

const sample = (depth: Depth): string =>
  renderScreen(state({ theme: makeTheme(depth, true) })).rows.join('');

test('each color depth uses its own color codes', () => {
  assert.ok(sample('truecolor').includes(`${ESC}[38;2;`));
  assert.ok(sample('ansi256').includes(`${ESC}[38;5;`));
  assert.ok(!sample('ansi16').includes(`${ESC}[38;`));
  assert.ok(sample('ansi16').includes(`${ESC}[92m`));
});

test('TTY mode paints no surface backgrounds but keeps the chips', () => {
  const tty = renderScreen(state({ mode: 'tty', theme: makeTheme('truecolor', false) }));
  const joined = tty.rows.join('');
  assert.ok(!joined.includes(`${ESC}[48;2;11;15;14m`));
  assert.ok(joined.includes(`${ESC}[48;2;30;40;37m`));
});

test('a scrolled transcript shows the scroll indicator and a different window', () => {
  const entries: Entry[] = Array.from({ length: 60 }, (_, index) => ({
    kind: 'assistant' as const,
    text: `line ${index + 1}`,
  }));
  for (const mode of MODES) {
    const bottom = renderScreen(state({ mode, entries, height: 20 }));
    assert.ok(bottom.maxScroll > 0);
    assert.ok(bottom.viewport > 0);
    const scrolled = renderScreen(state({ mode, entries, height: 20, scrollOffset: 5 }));
    assert.match(plain(scrolled.rows), /↑ 5 lines/u);
    assert.notDeepEqual(bottom.rows, scrolled.rows);
    const clamped = renderScreen(state({ mode, entries, height: 20, scrollOffset: 10_000 }));
    assert.match(plain(clamped.rows), /line 1\b/u);
  }
});

test('the working line shows the spinner, lane, and seconds while a turn runs', () => {
  const screen = renderScreen(
    state({ entries: CHAT, activity: { spinner: '⠙', label: 'Kimi K3.1 Pro', seconds: 12 } }),
  );
  assert.match(plain(screen.rows), /⠙ Working · Kimi K3\.1 Pro · 12s/u);
});

test('the picker lists items, filters by query, and wraps the selection', () => {
  const options = ['alpha task', 'beta task', 'gamma fix'].map((label, index) => ({
    value: `s${index}`,
    item: { label, detail: 'done', aside: `${index}m ago` },
  }));
  let picker = openPicker('sessions', 'Sessions', 'Search sessions', 'No sessions yet', options);
  assert.equal(pickerView(picker).items.length, 3);
  picker = movePicker(picker, -1);
  assert.equal(selected(picker)?.value, 's2');
  picker = typePicker(picker, 'task');
  assert.deepEqual(
    pickerView(picker).items.map((item) => item.label),
    ['alpha task', 'beta task'],
  );
  picker = typePicker(picker, 'zzz');
  assert.equal(pickerView(picker).empty, 'No matches');
  picker = erasePicker(erasePicker(erasePicker(picker)));
  assert.equal(picker.query, 'task');
  for (const mode of MODES) {
    const screen = renderScreen(state({ mode, picker: pickerView(picker) }));
    const text = plain(screen.rows);
    assert.match(text, /Sessions/u);
    assert.match(text, /alpha task/u);
    assert.doesNotMatch(text, /gamma fix/u);
  }
  const full = plain(renderScreen(state({ picker: pickerView(picker) })).rows).split('\n');
  const titleLine = full.findIndex((row) => row.includes('Sessions'));
  assert.ok(titleLine > 0);
  assert.match(full[titleLine - 1] ?? '', /─/u);
  const lastItem = full.findLastIndex((row) => row.includes('beta task'));
  assert.ok(lastItem > titleLine);
  assert.ok(full.slice(lastItem + 1, lastItem + 3).some((row) => /─/u.test(row)));
});

test('the key parser reads function keys, wheel events, split pastes, and a bare escape', () => {
  const parser = createKeyParser();
  assert.deepEqual(parser.feed('\x1bOQ'), [{ kind: 'key', name: 'f2' }]);
  assert.deepEqual(parser.feed('\x1b[12~'), [{ kind: 'key', name: 'f2' }]);
  assert.deepEqual(parser.feed('\x1bOP'), [{ kind: 'key', name: 'f1' }]);
  assert.deepEqual(parser.feed('\x1b[<64;10;5M\x1b[<65;10;5M'), [
    { kind: 'wheel', direction: 'up' },
    { kind: 'wheel', direction: 'down' },
  ]);
  assert.deepEqual(parser.feed('\x1b[<0;10;5M'), [{ kind: 'click', col: 9, row: 4 }]);
  assert.deepEqual(parser.feed('\x1b[<32;12;5M'), [{ kind: 'drag', col: 11, row: 4 }]);
  assert.deepEqual(parser.feed('\x1b[<0;12;5m'), [{ kind: 'release', col: 11, row: 4 }]);
  assert.deepEqual(parser.feed('\x1b[200~line one\n'), []);
  assert.deepEqual(parser.feed('line two\x1b[201~x'), [
    { kind: 'paste', text: 'line one\nline two' },
    { kind: 'char', char: 'x' },
  ]);
  assert.deepEqual(parser.feed('\x1b'), [{ kind: 'key', name: 'escape' }]);
  assert.deepEqual(parser.feed('\x1b[1;5A\x12\x0b'), [
    { kind: 'key', name: 'scrollup' },
    { kind: 'char', char: '\x12' },
    { kind: 'char', char: '\x0b' },
  ]);
  assert.deepEqual(parser.feed('\x1b[99;9Z'), []);
});

test('saved money label says saved and handles tiny positive amounts', () => {
  assert.equal(savedLabel(0), '$0.00 saved');
  assert.equal(savedLabel(0.004), '<$0.01 saved');
  assert.equal(savedLabel(0.95), '$0.95 saved');
  assert.equal(savedLabel(12.3), '$12.30 saved');
});

test('help explains routing and says activity summaries can be expanded', () => {
  const text = helpReport()
    .map((entry) => entry.text)
    .join('\n');
  assert.match(text, /how it works/u);
  assert.match(text, /Auto route/u);
  assert.match(text, /hands off context/u);
  assert.match(text, /activity summary/u);
});

test('clicking an activity summary can expand just that group', () => {
  const entries: Entry[] = [
    { kind: 'user', text: 'run a check' },
    { kind: 'thought', text: 'I should inspect the file.' },
    { kind: 'tool', text: 'shell git status' },
    { kind: 'assistant', text: 'Done.' },
  ];
  const collapsed = renderScreen(state({ width: 100, height: 30, entries }));
  const hit = collapsed.clickTargets[0];
  assert.ok(hit !== undefined);
  assert.match(plain(collapsed.rows).split('\n')[hit.row] ?? '', /\+ 1 command, 1 thought/u);
  const expanded = renderScreen(
    state({ width: 100, height: 30, entries, expandedActivities: [hit.group] }),
  );
  const rows = plain(expanded.rows);
  assert.match(rows, /- 1 command, 1 thought/u);
  assert.match(rows, /I should inspect the file\./u);
  assert.match(rows, /shell git status/u);
});

test('TTY user messages are compact and keep a blank margin before the reply', () => {
  const rows = plain(
    renderScreen(
      state({
        width: 100,
        height: 26,
        mode: 'tty',
        entries: [
          { kind: 'user', text: 'first line' },
          { kind: 'assistant', text: 'reply line' },
        ],
      }),
    ).rows,
  ).split('\n');
  const user = rows.findIndex((row) => row.includes('first line'));
  assert.ok(user > 0);
  assert.match(rows[user - 1] ?? '', /─/u);
  assert.equal(rows[user + 1]?.trim() ?? '', '');
  assert.match(rows[user + 2] ?? '', /reply line/u);
});

test('relative times read like a person would say them', () => {
  const now = new Date(2026, 11, 15, 12, 0).getTime();
  assert.equal(relativeTime(now, now - 10_000), 'just now');
  assert.equal(relativeTime(now, now - 5 * 60_000), '5m ago');
  assert.equal(relativeTime(now, now - 3 * 3_600_000), '3h ago');
  assert.equal(relativeTime(now, new Date(2026, 11, 14, 9, 0).getTime()), 'Yesterday');
  assert.equal(relativeTime(now, new Date(2026, 11, 2, 9, 0).getTime()), 'Dec 2');
  assert.equal(relativeTime(now, new Date(2025, 4, 9, 9, 0).getTime()), 'May 9 2025');
});

test('paths shorten to the home directory', () => {
  assert.equal(shortenPath('/home/me/code/app', '/home/me'), '~/code/app');
  assert.equal(shortenPath('/home/me', '/home/me'), '~');
  assert.equal(shortenPath('/home/meow', '/home/me'), '/home/meow');
  assert.equal(shortenPath('/srv/app', ''), '/srv/app');
});

test('the git branch comes from HEAD, a worktree pointer, or a detached commit', () => {
  const root = mkdtempSync(join(tmpdir(), 'freecode-branch-'));
  const repo = join(root, 'repo');
  mkdirSync(join(repo, '.git'), { recursive: true });
  mkdirSync(join(repo, 'src', 'deep'), { recursive: true });
  writeFileSync(join(repo, '.git', 'HEAD'), 'ref: refs/heads/feature/tui\n');
  assert.equal(gitBranch(join(repo, 'src', 'deep')), 'feature/tui');
  const tree = join(root, 'tree');
  mkdirSync(join(root, 'meta'), { recursive: true });
  mkdirSync(tree, { recursive: true });
  writeFileSync(join(tree, '.git'), `gitdir: ${join(root, 'meta')}\n`);
  writeFileSync(join(root, 'meta', 'HEAD'), '0123456789abcdef0123456789abcdef01234567\n');
  assert.equal(gitBranch(tree), '0123456');
  rmSync(root, { recursive: true, force: true });
});

test('plain rows keep the visible text', () => {
  assert.equal(plainRow({ line: robotIcon(), base: 'ink' }), '▐▪▪▌');
});
