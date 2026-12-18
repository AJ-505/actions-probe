import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import type { Lane } from '../../src/catalog/lanes.ts';
import { runOpencode } from '../../src/drivers/opencode.ts';
import type { DriverEvent } from '../../src/drivers/types.ts';
import { activateFakeCommand, writeFakeCommand } from './fake-command.ts';

const root = mkdtempSync(join(tmpdir(), 'freecode-oc-retry-'));
after(() => rmSync(root, { recursive: true, force: true }));

const lane: Lane = {
  id: 'fake',
  label: 'Fake',
  model: 'fake-model',
  provider: 'fake',
  driver: { kind: 'opencode', model: 'fake/model' },
  roles: ['execute'],
  speed: 1,
  buckets: ['fake'],
  terms: { trainsOnPrompts: false, needsAccount: false, needsPhone: false, grey: false },
  enabled: true,
  notes: '',
};

const count = join(root, 'count');

const POSIX_FAKE = [
  '#!/bin/sh',
  'n=0',
  'if [ -f "$FAKE_COUNT" ]; then n=$(cat "$FAKE_COUNT"); fi',
  'n=$((n+1))',
  'echo "$n" > "$FAKE_COUNT"',
  'if [ "$n" -eq 1 ]; then echo "Standalone server exited before reporting readiness" >&2; exit 1; fi',
  'printf \'%s\\n\' \'{"type":"text","sessionID":"ses_retry","part":{"text":"OK"}}\' \'{"type":"step_finish","sessionID":"ses_retry","part":{"tokens":{"input":10,"output":2}}}\'',
  'exit 0',
].join('\n');

const WINDOWS_FAKE = [
  "const fs = require('node:fs');",
  'const file = process.env.FAKE_COUNT;',
  "const previous = file && fs.existsSync(file) ? Number(fs.readFileSync(file, 'utf8')) : 0;",
  'const count = previous + 1;',
  'fs.writeFileSync(file, String(count));',
  'if (count === 1) {',
  "  fs.writeSync(2, 'Standalone server exited before reporting readiness\\n');",
  '  process.exit(1);',
  '}',
  'const lines = [',
  "  JSON.stringify({ type: 'text', sessionID: 'ses_retry', part: { text: 'OK' } }),",
  "  JSON.stringify({ type: 'step_finish', sessionID: 'ses_retry', part: { tokens: { input: 10, output: 2 } } }),",
  '];',
  "fs.writeSync(1, `${lines.join('\\n')}\\n`);",
  'process.exit(0);',
].join('\n');

const fake = writeFakeCommand(join(root, 'bin'), 'opencode', POSIX_FAKE, WINDOWS_FAKE);

test('an early standalone readiness failure is retried once without a breaker', async () => {
  const previousCount = process.env.FAKE_COUNT;
  const restore = activateFakeCommand(fake);
  process.env.FAKE_COUNT = count;
  try {
    const events: DriverEvent[] = [];
    const turn = await runOpencode(
      {
        lane,
        prompt: 'say ok',
        cwd: root,
        timeoutMs: 10_000,
        signal: new AbortController().signal,
        onEvent: (event) => events.push(event),
      },
      'fake/model',
    );
    assert.equal(turn.failure, null);
    assert.equal(turn.text.trim(), 'OK');
    assert.equal(turn.requests, 1);
    assert.equal(turn.session, 'ses_retry');
    assert.ok(events.some((event) => event.kind === 'text'));
  } finally {
    if (previousCount === undefined) delete process.env.FAKE_COUNT;
    else process.env.FAKE_COUNT = previousCount;
    restore();
  }
});
