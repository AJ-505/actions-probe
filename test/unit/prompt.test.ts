import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { after, test } from 'node:test';
import {
  browserCommand,
  clipboardReaders,
  readClipboard,
  secretStep,
} from '../../src/cli/prompt.ts';

const root = mkdtempSync(join(tmpdir(), 'freecode-prompt-'));
after(() => rmSync(root, { recursive: true, force: true }));

test('secretStep accepts both backspace codes and cancels on Ctrl+C', () => {
  assert.deepEqual(secretStep('abc', '\b'), { kind: 'backspace', value: 'ab', echo: true });
  assert.deepEqual(secretStep('abc', '\u007f'), { kind: 'backspace', value: 'ab', echo: true });
  assert.deepEqual(secretStep('', '\b'), { kind: 'backspace', value: '', echo: false });
  assert.deepEqual(secretStep('abc', 'd'), { kind: 'append', value: 'abcd' });
  assert.deepEqual(secretStep('  key  ', '\r'), { kind: 'done', value: 'key' });
  assert.deepEqual(secretStep('key', '\n'), { kind: 'done', value: 'key' });
  assert.deepEqual(secretStep('abc', '\u0003'), { kind: 'cancel' });
});

test('clipboard readers and browser commands are selected per platform', () => {
  assert.deepEqual(clipboardReaders('win32')[0], [
    'powershell.exe',
    ['-NoProfile', '-Command', 'Get-Clipboard'],
  ]);
  assert.deepEqual(clipboardReaders('darwin')[0], ['pbpaste', []]);
  assert.deepEqual(clipboardReaders('linux')[0], ['wl-paste', ['--no-newline']]);
  assert.equal(browserCommand('win32'), 'explorer');
  assert.equal(browserCommand('darwin'), 'open');
  assert.equal(browserCommand('linux'), 'xdg-open');
});

test('readClipboard returns trimmed output from the platform reader', () => {
  const bin = join(root, 'clip-bin');
  mkdirSync(bin, { recursive: true });
  const pbpaste = join(bin, 'pbpaste');
  writeFileSync(pbpaste, '#!/bin/sh\nprintf "copied-key\\n"\n');
  chmodSync(pbpaste, 0o755);
  const previous = process.env.PATH;
  process.env.PATH = `${bin}${delimiter}${previous ?? ''}`;
  try {
    assert.equal(readClipboard('darwin'), 'copied-key');
  } finally {
    if (previous === undefined) delete process.env.PATH;
    else process.env.PATH = previous;
  }
});
