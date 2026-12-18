import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COPY_KEY,
  assistantResponses,
  cleanCopyText,
  copyOutcome,
  parseCopyArgument,
  transcriptText,
} from '../../src/cli/tui/copy.ts';
import { createKeyParser } from '../../src/cli/tui/keys.ts';
import type { Entry } from '../../src/cli/tui/transcript.ts';

const CHAT: Entry[] = [
  { kind: 'user', text: 'first task' },
  { kind: 'notice', text: '⇄ NVIDIA NIM, Kimi K3.1 Pro' },
  { kind: 'thought', text: 'Let me inspect the parser.' },
  { kind: 'assistant', text: 'First part of the answer.' },
  { kind: 'tool', text: 'read src/parser.ts' },
  { kind: 'assistant', text: '\x1b[32mSecond part 世界.\x1b[0m' },
  { kind: 'receipt', text: 'turn · 2 req · 2 tools' },
  { kind: 'success', text: 'done on NVIDIA NIM' },
  { kind: 'user', text: 'second task' },
  { kind: 'assistant', text: 'Final answer\nwith two lines.' },
  { kind: 'assistant', text: '   \n  ' },
  { kind: 'dim', text: '' },
];

test('assistant responses group text by user turns and strip terminal codes', () => {
  assert.deepEqual(assistantResponses(CHAT), [
    'First part of the answer.\n\nSecond part 世界.',
    'Final answer\nwith two lines.',
  ]);
  assert.equal(cleanCopyText('a\r\nb\u0000c\x1b[31md\x1b[0m'), 'a\nbcd');
  assert.deepEqual(assistantResponses([{ kind: 'user', text: 'empty' }]), []);
});

test('transcript copy formats every visible entry as readable plain text', () => {
  const entries: Entry[] = [
    { kind: 'user', text: 'fix the parser' },
    { kind: 'notice', text: '⇄ NVIDIA NIM, Kimi K3.1 Pro' },
    { kind: 'thought', text: 'check the tokenizer' },
    { kind: 'assistant', text: 'Here is the fix.' },
    { kind: 'tool', text: 'edit src/parser.ts' },
    { kind: 'heading', text: 'review' },
    { kind: 'warn', text: 'watch out' },
    { kind: 'error', text: 'tool edit failed' },
    { kind: 'receipt', text: 'turn · 1 req' },
    { kind: 'success', text: 'done on NVIDIA NIM' },
    { kind: 'raw', text: 'raw line' },
    { kind: 'dim', text: '' },
  ];
  assert.equal(
    transcriptText(entries),
    [
      'You: fix the parser',
      '⇄ NVIDIA NIM, Kimi K3.1 Pro',
      'Thinking: check the tokenizer',
      'Assistant: Here is the fix.',
      'Tool: edit src/parser.ts',
      '## review',
      'Warning: watch out',
      'Error: tool edit failed',
      'turn · 1 req',
      'done on NVIDIA NIM',
      'raw line',
    ].join('\n\n'),
  );
});

test('parseCopyArgument accepts empty, last, all, and positive indexes', () => {
  assert.deepEqual(parseCopyArgument(''), { kind: 'last', index: 1 });
  assert.deepEqual(parseCopyArgument('last'), { kind: 'last', index: 1 });
  assert.deepEqual(parseCopyArgument('LAST'), { kind: 'last', index: 1 });
  assert.deepEqual(parseCopyArgument('all'), { kind: 'all' });
  assert.deepEqual(parseCopyArgument('2'), { kind: 'last', index: 2 });
  for (const bad of ['0', '-1', '1.5', 'abc', '999999999999999999999999']) {
    assert.equal(parseCopyArgument(bad), null);
  }
});

test('/copy selects the last response, nth-last response, or full transcript', () => {
  assert.deepEqual(copyOutcome(CHAT, ''), {
    ok: true,
    label: 'last response',
    text: 'Final answer\nwith two lines.',
  });
  assert.deepEqual(copyOutcome(CHAT, 'last'), {
    ok: true,
    label: 'last response',
    text: 'Final answer\nwith two lines.',
  });
  assert.deepEqual(copyOutcome(CHAT, '2'), {
    ok: true,
    label: 'response 2',
    text: 'First part of the answer.\n\nSecond part 世界.',
  });
  const all = copyOutcome(CHAT, 'all');
  assert.ok(all.ok);
  if (all.ok) {
    assert.equal(all.label, 'transcript');
    assert.match(all.text, /^You: first task\n\n⇄ NVIDIA NIM/u);
    assert.match(all.text, /Assistant: Final answer\nwith two lines\.$/u);
    assert.ok(!all.text.includes('\x1b'));
  }
});

test('/copy handles empty transcripts, missing responses, missing indexes, and bad usage', () => {
  assert.deepEqual(copyOutcome([], ''), {
    ok: false,
    message: 'No assistant response to copy yet',
  });
  assert.deepEqual(copyOutcome([], 'all'), { ok: false, message: 'Transcript is empty' });
  assert.deepEqual(copyOutcome([{ kind: 'user', text: 'only task' }], 'all'), {
    ok: true,
    label: 'transcript',
    text: 'You: only task',
  });
  assert.deepEqual(copyOutcome(CHAT, '3'), {
    ok: false,
    message: 'No assistant response 3 (only 2 available)',
  });
  assert.deepEqual(copyOutcome(CHAT, '0'), {
    ok: false,
    message: 'usage: /copy [all|last|n]',
  });
  assert.deepEqual(copyOutcome(CHAT, 'nope'), {
    ok: false,
    message: 'usage: /copy [all|last|n]',
  });
});

test('Ctrl+Y parses as the copy control key', () => {
  assert.equal(COPY_KEY, '\x19');
  assert.deepEqual(createKeyParser().feed(COPY_KEY), [{ kind: 'char', char: COPY_KEY }]);
  assert.deepEqual(createKeyParser().feed(`ab${COPY_KEY}`), [
    { kind: 'char', char: 'a' },
    { kind: 'char', char: 'b' },
    { kind: 'char', char: COPY_KEY },
  ]);
});
