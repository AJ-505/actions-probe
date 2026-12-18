import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import {
  browserCommand,
  clipboardReaders,
  readClipboard,
  secretStep,
} from '../../src/cli/prompt.ts';
import { activateFakeCommand, writeFakeCommand } from './fake-command.ts';

const root = mkdtempSync(join(tmpdir(), 'freecode-prompt-'));
after(() => rmSync(root, { recursive: true, force: true }));

const WINDOWS_FAKE = [
  "const fs = require('node:fs');",
  "fs.writeSync(1, 'copied-key\\n');",
  'process.exit(0);',
].join('\n');

const pbpaste = writeFakeCommand(
  join(root, 'clip-bin'),
  'pbpaste',
  '#!/bin/sh\nprintf "copied-key\\n"\n',
  WINDOWS_FAKE,
);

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
  const restore = activateFakeCommand(pbpaste);
  try {
    assert.equal(readClipboard('darwin'), 'copied-key');
  } finally {
    restore();
  }
});
