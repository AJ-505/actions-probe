import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { test } from 'node:test';
import {
  hostClipboardCommands,
  OSC52_END,
  OSC52_START,
  osc52Sequence,
  writeClipboard,
  type ClipboardRunner,
} from '../../src/cli/clipboard.ts';

type SpawnCall = {
  readonly command: string;
  readonly args: readonly string[];
  readonly input: string;
};

const runner = (accepted: readonly string[]) => {
  const calls: SpawnCall[] = [];
  const run: ClipboardRunner = async (command, args, input) => {
    calls.push({ command, args, input });
    return accepted.includes(command);
  };
  return { calls, run };
};

const terminal = () => {
  const writes: string[] = [];
  const write = (sequence: string): void => {
    writes.push(sequence);
  };
  return { writes, write };
};

const decode = (sequence: string): string => {
  const payload = sequence.slice(OSC52_START.length, sequence.length - OSC52_END.length);
  return Buffer.from(payload, 'base64').toString('utf8');
};

test('OSC 52 encodes ASCII, Unicode, and multiline text as UTF-8 base64', () => {
  for (const text of ['hello', 'héllo 世界 🚀', 'line one\nline two', 'key=sk-or-123']) {
    const sequence = osc52Sequence(text);
    assert.ok(sequence.startsWith(OSC52_START));
    assert.ok(sequence.endsWith(OSC52_END));
    assert.equal(decode(sequence), text);
    const payload = sequence.slice(OSC52_START.length, sequence.length - OSC52_END.length);
    assert.match(payload, /^[A-Za-z0-9+/]+={0,2}$/u);
  }
});

test('writeClipboard writes OSC 52 and sends host text through stdin only', async () => {
  const text = 'nvapi-secret-value 世界';
  const term = terminal();
  const spawned = runner(['xclip']);
  const result = await writeClipboard(text, {
    write: term.write,
    run: spawned.run,
    platform: 'linux',
  });
  assert.deepEqual(result, { ok: true, osc52: true, host: 'xclip' });
  assert.equal(term.writes.length, 1);
  assert.equal(decode(term.writes[0] ?? ''), text);
  assert.deepEqual(
    spawned.calls.map((call) => call.command),
    ['wl-copy', 'xclip'],
  );
  assert.ok(spawned.calls.every((call) => call.input === text));
  for (const call of spawned.calls) {
    assert.ok(!call.command.includes(text));
    assert.ok(call.args.every((arg) => !arg.includes(text)));
  }
});

test('writeClipboard keeps trying host commands until one accepts the text', async () => {
  const text = 'fallback text';
  const term = terminal();
  const spawned = runner(['xsel']);
  const result = await writeClipboard(text, {
    write: term.write,
    run: spawned.run,
    platform: 'linux',
  });
  assert.deepEqual(result, { ok: true, osc52: true, host: 'xsel' });
  assert.deepEqual(
    spawned.calls.map((call) => call.command),
    ['wl-copy', 'xclip', 'xsel'],
  );
  assert.deepEqual(spawned.calls.at(-1)?.args, ['--clipboard', '--input']);
});

test('writeClipboard skips OSC 52 for large text and still uses the host clipboard', async () => {
  const text = 'abc'.repeat(20);
  const term = terminal();
  const spawned = runner(['pbcopy']);
  const result = await writeClipboard(text, {
    write: term.write,
    run: spawned.run,
    platform: 'linux',
    maxOsc52Bytes: 16,
  });
  assert.deepEqual(result, { ok: true, osc52: false, host: 'pbcopy' });
  assert.equal(term.writes.length, 0);
  assert.ok(spawned.calls.every((call) => call.input === text));
});

test('writeClipboard reports failure for empty text and strips NUL before writing', async () => {
  const term = terminal();
  const emptyHost = runner([]);
  const empty = await writeClipboard('', { write: term.write, run: emptyHost.run });
  assert.deepEqual(empty, { ok: false, osc52: false, host: null });
  assert.equal(term.writes.length, 0);
  assert.equal(emptyHost.calls.length, 0);

  const failedHost = runner([]);
  const failed = await writeClipboard('text', {
    write: null,
    run: failedHost.run,
    platform: 'linux',
  });
  assert.deepEqual(failed, { ok: false, osc52: false, host: null });
  assert.equal(failedHost.calls.length, 5);

  const cleaned = await writeClipboard('a\0b', {
    write: term.write,
    run: runner([]).run,
    platform: 'linux',
  });
  assert.equal(cleaned.osc52, true);
  assert.equal(decode(term.writes[0] ?? ''), 'ab');
});

test('host clipboard candidates match each platform', () => {
  assert.deepEqual(
    hostClipboardCommands('darwin').map((candidate) => candidate.command),
    ['pbcopy'],
  );
  assert.deepEqual(
    hostClipboardCommands('win32').map((candidate) => candidate.command),
    ['clip.exe'],
  );
  assert.deepEqual(
    hostClipboardCommands('linux').map((candidate) => candidate.command),
    ['wl-copy', 'xclip', 'xsel', 'pbcopy', 'clip.exe'],
  );
  assert.deepEqual(hostClipboardCommands('linux')[1]?.args, ['-selection', 'clipboard']);
});
