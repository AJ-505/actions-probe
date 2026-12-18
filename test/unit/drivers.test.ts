import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Lane } from '../../src/catalog/lanes.ts';
import { runAcp, permissionAnswer, acpMessage } from '../../src/drivers/acp.ts';
import { agyArgs, agyResult } from '../../src/drivers/agy.ts';
import { classify } from '../../src/drivers/failure.ts';
import { opencodeArgs, opencodeEvents } from '../../src/drivers/opencode.ts';
import { absorb, emptyTally, type DriverEvent, type TurnInput } from '../../src/drivers/types.ts';

const replay = (path: string) => {
  const tally = emptyTally();
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    for (const event of opencodeEvents(line, tally.session)) absorb(tally, event);
  }
  return tally;
};

test('opencode-success-stream-counts-requests-tools-text-and-tokens', () => {
  const tally = replay('test/fixtures/opencode/success-with-tool.jsonl');
  assert.equal(tally.requests, 2);
  assert.equal(tally.tools, 1);
  assert.equal(tally.text.trim(), 'DS OK');
  assert.equal(tally.usage.input, 11837 + 181);
  assert.equal(tally.usage.cached, 512 + 12288);
  assert.equal(tally.failure, null);
  assert.match(tally.session ?? '', /^ses_/u);
});

test('opencode-insufficient-balance-is-a-spent-bucket', () => {
  const tally = replay('test/fixtures/opencode/insufficient-balance.jsonl');
  assert.equal(tally.failure?.shape, 'spent');
  assert.equal(tally.failure?.status, 402);
});

test('opencode-emits-reasoning-blocks-as-thought-events', () => {
  const events = opencodeEvents(
    JSON.stringify({
      type: 'reasoning',
      sessionID: 'ses_r',
      part: { type: 'reasoning', text: 'checking tests' },
    }),
    null,
  );
  assert.ok(events.some((event) => event.kind === 'session' && event.id === 'ses_r'));
  assert.deepEqual(
    events.find((event) => event.kind === 'thought'),
    { kind: 'thought', text: 'checking tests' },
  );
});

test('opencode-ignores-lines-that-are-not-json', () => {
  assert.deepEqual(opencodeEvents('warning: something', null), []);
});

test('agy-headless-json-maps-response-usage-and-session', () => {
  const events = agyResult(
    JSON.stringify({
      conversation_id: 'conv_1',
      status: 'SUCCESS',
      response: 'OK\n',
      usage: {
        input_tokens: 12621,
        output_tokens: 196,
        thinking_tokens: 194,
        cache_read_tokens: 5,
      },
    }),
  );
  assert.deepEqual(events[0], { kind: 'session', id: 'conv_1' });
  assert.deepEqual(events[1], { kind: 'text', text: 'OK\n' });
  assert.deepEqual(events[2], { kind: 'step', usage: { input: 12621, output: 390, cached: 5 } });
  assert.ok(agyArgs('gemini-4-hydrogen', 'Reply OK').includes('--print=Reply OK'));
  assert.ok(agyArgs('gemini-4-hydrogen', 'Reply OK').includes('--dangerously-skip-permissions'));
  const failed = agyResult(JSON.stringify({ status: 'ERROR', error: 'quota exceeded' }));
  assert.equal(failed[0]?.kind, 'failure');
  assert.equal(failed[0]?.kind === 'failure' ? failed[0].failure.shape : '', 'spent');
});

test('opencode-runs-standalone-so-two-spawned-turns-do-not-share-a-server', () => {
  const args = opencodeArgs('opencode/deepseek-v4.1-flash-free', 'fix it');
  assert.ok(args.includes('--standalone'));
  assert.ok(args.includes('--auto'));
  assert.ok(args.includes('--thinking'));
  assert.equal(args.at(-1), 'fix it');
  assert.equal(args.at(-2), '--');
});

const shape = (
  type: string,
  message: string,
  status: number | null,
  retryAfterMs: number | null = null,
) => classify({ type, message, status, retryAfterMs }).shape;

test('the-classifier-separates-the-five-shapes', () => {
  assert.equal(shape('FreeUsageLimitError', 'Free usage limit reached.', 429), 'spent');
  assert.equal(shape('provider.free-limit', 'limit', 429, 3_600_000), 'spent');
  assert.equal(shape('api', 'Rate limit reached', 429, 300_000), 'rate');
  assert.equal(shape('api', 'Rate limit reached', 429, 3_000), 'rate');
  assert.equal(shape('api', 'Too many requests', 429, 2000), 'rate');
  assert.equal(shape('api', 'Too many requests', 429), 'rate');
  assert.equal(shape('api', 'Insufficient Balance', 402), 'spent');
  assert.equal(shape('exit', 'Free usage limit reached', null), 'spent');
  assert.equal(shape('api', 'The model is overloaded', 503), 'capacity');
  assert.equal(shape('api', 'Invalid API key', 401), 'auth');
  assert.equal(shape('exit', 'RESOURCE_EXHAUSTED: quota exceeded for the day', null), 'spent');
  assert.equal(shape('exit', 'Segmentation fault', null), 'crash');
});

test('acp-permission-prefers-allow-and-cancels-when-none-exists', () => {
  assert.deepEqual(
    permissionAnswer({
      options: [
        { optionId: 'n', kind: 'reject_once' },
        { optionId: 'y', kind: 'allow_once' },
      ],
    }),
    { outcome: { outcome: 'selected', optionId: 'y' } },
  );
  assert.deepEqual(permissionAnswer({ options: [{ optionId: 'n', kind: 'reject_once' }] }), {
    outcome: { outcome: 'cancelled' },
  });
});

test('acp-quota-error-code-is-spent', () => {
  const message = acpMessage(
    JSON.stringify({ jsonrpc: '2.0', id: 3, error: { code: -32003, message: 'Quota exceeded' } }),
  );
  assert.equal(message.kind, 'response');
  assert.equal(message.kind === 'response' ? message.error?.shape : null, 'spent');
});

const fakeLane: Lane = {
  id: 'fake',
  label: 'Fake ACP agent',
  model: 'fake-model',
  provider: 'fake',
  driver: { kind: 'acp', command: process.execPath, args: [] },
  roles: ['execute'],
  speed: 1,
  buckets: ['fake'],
  terms: { trainsOnPrompts: false, needsAccount: false, needsPhone: false, grey: false },
  enabled: true,
  notes: '',
};

const turnInput = (events: DriverEvent[]): TurnInput => ({
  lane: fakeLane,
  prompt: 'run the tests',
  cwd: process.cwd(),
  timeoutMs: 10_000,
  signal: new AbortController().signal,
  onEvent: (event) => events.push(event),
});

const fakeArgs = (mode: string) => [
  '--disable-warning=ExperimentalWarning',
  'test/fixtures/fake-acp.ts',
  mode,
];

test('acp-turn-streams-text-approves-tools-and-ends-cleanly', async () => {
  const events: DriverEvent[] = [];
  const turn = await runAcp(turnInput(events), process.execPath, fakeArgs('ok'));
  assert.equal(turn.failure, null);
  assert.equal(turn.text, 'All tests pass.');
  assert.equal(turn.tools, 1);
  assert.equal(turn.session, 'sess_1');
  assert.ok(events.some((event) => event.kind === 'tool' && event.status === 'completed'));
});

test('acp-quota-and-auth-errors-surface-as-failures', async () => {
  const quota = await runAcp(turnInput([]), process.execPath, fakeArgs('quota'));
  assert.equal(quota.failure?.shape, 'spent');
  assert.ok((quota.failure?.retryAfterMs ?? 0) > 0);
  const auth = await runAcp(turnInput([]), process.execPath, fakeArgs('auth'));
  assert.equal(auth.failure?.shape, 'auth');
});

test('a-missing-agent-binary-is-a-crash-with-the-reason', async () => {
  const turn = await runAcp(turnInput([]), 'freecode-no-such-agent', []);
  assert.equal(turn.failure?.shape, 'crash');
  assert.match(turn.failure?.message ?? '', /ENOENT/u);
});
