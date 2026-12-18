import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Failure } from '../../src/drivers/failure.ts';
import type { Turn, TurnInput } from '../../src/drivers/types.ts';
import { DEFAULT_POLICY, type Policy } from '../../src/engine/route.ts';
import { createSession, type SessionEvent } from '../../src/session/run.ts';
import { loadCatalog } from '../../src/state/catalog.ts';
import { resolvePaths } from '../../src/state/paths.ts';
import { openStore, type Store } from '../../src/state/store.ts';

const MONDAY_10 = Date.UTC(2026, 11, 14, 10);
const SESSION_POLICY: Policy = { ...DEFAULT_POLICY, speedWeight: 0 };

const catalog = (() => {
  const loaded = loadCatalog(resolvePaths({ HOME: '/nonexistent-freecode-home' }));
  assert.ok(loaded.ok, loaded.ok ? '' : loaded.error);
  return loaded.value;
})();

const turn = (overrides: Partial<Turn>): Turn => ({
  text: '',
  tools: 0,
  requests: 1,
  usage: { input: 100, output: 10, cached: 0 },
  failure: null,
  session: 'ses_x',
  durationMs: 5,
  ...overrides,
});

const failure = (shape: Failure['shape'], retryAfterMs: number | null = null): Failure => ({
  shape,
  message: `${shape} happened`,
  status: null,
  retryAfterMs,
});

type Script = Readonly<Record<string, readonly Turn[]>>;

const harness = (
  script: Script,
  ready: readonly string[] = ['nim-kimi', 'zen-deepseek', 'zen-muse'],
  signal: AbortSignal = new AbortController().signal,
  policy: Policy = SESSION_POLICY,
  requestOptions: {
    readonly plan?: boolean;
    readonly review?: boolean;
    readonly maxHandoffs?: number;
  } = {},
) => {
  const opened = openStore(':memory:');
  assert.ok(opened.ok);
  const store: Store = opened.value;
  const calls: TurnInput[] = [];
  const events: SessionEvent[] = [];
  const used = new Map<string, number>();
  const sleeps: number[] = [];
  let now = MONDAY_10;
  const session = createSession(
    {
      store,
      catalog,
      policy,
      readiness: (laneId) => ({ ready: ready.includes(laneId), why: 'not set up' }),
      clock: () => now,
      sleep: async (ms) => {
        sleeps.push(ms);
        now += ms;
      },
      runTurn: async (input) => {
        calls.push(input);
        const index = used.get(input.lane.id) ?? 0;
        used.set(input.lane.id, index + 1);
        now += 60_000;
        const result = script[input.lane.id]?.[index] ?? turn({ failure: failure('crash') });
        if (result.text !== '') input.onEvent({ kind: 'text', text: result.text });
        return result;
      },
      git: () => ({
        repo: true,
        branch: 'main',
        head: 'abc123',
        status: ' M src/a.ts',
        diffstat: ' src/a.ts | 2 +-',
        diff: '-old\n+new',
        log: 'abc123 first',
      }),
      newId: () => 'session-1',
    },
    {
      task: 'Fix the failing parser test',
      cwd: '/repo',
      plan: requestOptions.plan ?? false,
      review: requestOptions.review ?? false,
      maxHandoffs: requestOptions.maxHandoffs ?? 4,
      timeoutMs: 60_000,
      signal,
      onEvent: (event) => events.push(event),
    },
  );
  return { session, store, calls, events, sleeps };
};

test('a-healthy-lane-finishes-the-task-and-charges-its-bucket', async () => {
  const { session, store, calls } = harness({
    'nim-kimi': [turn({ text: 'Fixed.', requests: 3 })],
  });
  const result = await session.run();
  assert.equal(result.outcome, 'done');
  assert.equal(result.lane, 'nim-kimi');
  assert.equal(calls[0]?.prompt, 'Fix the failing parser test');
  assert.equal(store.usedSince('nim-rate', 0), 3);
  assert.equal(store.sessions(1)[0]?.status, 'done');
});

test('a-capacity-failure-hands-off-to-the-next-lane-with-a-packet', async () => {
  const { session, store, calls, events } = harness({
    'nim-kimi': [turn({ text: 'Started the fix.', tools: 2, failure: failure('capacity') })],
    'zen-deepseek': [turn({ text: 'Finished.', requests: 4 })],
  });
  const result = await session.run();
  assert.equal(result.outcome, 'done');
  assert.equal(result.lane, 'zen-deepseek');
  assert.equal(result.handoffs, 1);
  const packet = calls[1]?.prompt ?? '';
  assert.match(packet, /^---\nhandoff: 1/u);
  assert.match(packet, /## Task\n\ntrust: user\n\nFix the failing parser test/u);
  assert.match(packet, /\+new/u);
  assert.match(packet, /reason: "capacity happened"/u);
  assert.ok(store.laneHealth('nim-kimi', MONDAY_10 + 61_000).breakerUntil !== null);
  assert.equal(store.usedSince('zen-free', 0), 4);
  assert.ok(events.some((event) => event.kind === 'handoff' && event.to === 'zen-deepseek'));
});

test('a-spent-zen-bucket-is-marked-until-reset-and-both-zen-lanes-drop-out', async () => {
  const { session, store } = harness(
    {
      'zen-deepseek': [turn({ failure: failure('spent'), requests: 0 })],
      'nim-kimi': [turn({ failure: failure('auth') })],
    },
    ['zen-deepseek', 'zen-muse', 'nim-kimi'],
  );
  const result = await session.run();
  assert.notEqual(result.outcome, 'done');
  assert.equal(store.spentUntil('zen-free', MONDAY_10 + 5 * 60_000), Date.UTC(2026, 11, 15, 0, 50));
  assert.match(result.message, /No free lane can do execute now/u);
});

test('no-ready-lane-reports-the-reasons-without-running-anything', async () => {
  const { session, calls } = harness({}, []);
  const result = await session.run();
  assert.equal(result.outcome, 'exhausted');
  assert.equal(calls.length, 0);
  assert.match(result.message, /not set up/u);
});

test('a-rate-limit-hands-off-immediately-without-waiting', async () => {
  const { session, calls, events, store, sleeps } = harness({
    'nim-kimi': [turn({ text: 'Started.', failure: failure('rate', 3_000) })],
    'zen-deepseek': [turn({ text: 'Finished.' })],
  });
  const result = await session.run();
  assert.equal(result.outcome, 'done');
  assert.equal(result.lane, 'zen-deepseek');
  assert.equal(result.handoffs, 1);
  assert.equal(calls.length, 2);
  assert.equal(calls[0]?.lane.id, 'nim-kimi');
  assert.equal(calls[1]?.lane.id, 'zen-deepseek');
  assert.equal(calls[1]?.prompt.includes('handoff: 1'), true);
  assert.equal(sleeps.length, 0);
  assert.equal(
    events.some((event) => event.kind === 'failure'),
    false,
  );
  assert.ok(
    events.some(
      (event) =>
        event.kind === 'handoff' && event.failure.shape === 'rate' && event.to === 'zen-deepseek',
    ),
  );
  assert.ok(store.laneHealth('nim-kimi', MONDAY_10 + 61_000).breakerUntil !== null);
  assert.equal(store.laneHealth('nim-kimi', MONDAY_10 + 61_000).health, 1);
});

test('a-spent-limit-hands-off-quietly-without-lowering-health', async () => {
  const { session, calls, events, store } = harness({
    'nim-kimi': [turn({ failure: { ...failure('spent'), message: 'Free usage limit reached' } })],
    'zen-deepseek': [turn({ text: 'Finished.' })],
  });
  const result = await session.run();
  assert.equal(result.outcome, 'done');
  assert.equal(result.handoffs, 1);
  assert.equal(calls[1]?.lane.id, 'zen-deepseek');
  assert.equal(
    events.some((event) => event.kind === 'failure'),
    false,
  );
  assert.ok(events.some((event) => event.kind === 'handoff' && event.failure.shape === 'spent'));
  assert.equal(store.laneHealth('nim-kimi', MONDAY_10 + 61_000).health, 1);
});

test('handoff limit counts only real lane handoffs', async () => {
  const zero = harness(
    {
      'nim-kimi': [turn({ failure: failure('rate', 3_000) })],
      'zen-deepseek': [turn({ text: 'Finished.' })],
    },
    ['nim-kimi', 'zen-deepseek', 'zen-muse'],
    new AbortController().signal,
    SESSION_POLICY,
    { maxHandoffs: 0 },
  );
  const zeroResult = await zero.session.run();
  assert.equal(zeroResult.outcome, 'failed');
  assert.equal(zeroResult.handoffs, 0);
  assert.match(zeroResult.message, /handoff limit reached after 0 handoffs/u);
  assert.equal(zero.calls.length, 1);

  const one = harness(
    {
      'nim-kimi': [turn({ failure: failure('rate', 3_000) })],
      'zen-deepseek': [turn({ failure: failure('capacity') })],
    },
    ['nim-kimi', 'zen-deepseek', 'zen-muse'],
    new AbortController().signal,
    SESSION_POLICY,
    { maxHandoffs: 1 },
  );
  const oneResult = await one.session.run();
  assert.equal(oneResult.outcome, 'failed');
  assert.equal(oneResult.handoffs, 1);
  assert.match(oneResult.message, /handoff limit reached after 1 handoff/u);
  assert.deepEqual(
    one.calls.map((call) => call.lane.id),
    ['nim-kimi', 'zen-deepseek'],
  );
});

test('plan handoffs count in the final session result', async () => {
  const planPolicy: Policy = {
    ...SESSION_POLICY,
    floors: { ...SESSION_POLICY.floors, plan: 10 },
  };
  const { session, calls } = harness(
    {
      'nim-kimi': [turn({ failure: failure('rate', 3_000) }), turn({ text: 'Fixed.' })],
      'antigravity-hydrogen': [turn({ text: '1. Fix it' })],
    },
    ['nim-kimi', 'antigravity-hydrogen', 'zen-deepseek', 'zen-muse'],
    new AbortController().signal,
    planPolicy,
    { plan: true },
  );
  const result = await session.run();
  assert.equal(result.outcome, 'done');
  assert.equal(result.handoffs, 1);
  assert.deepEqual(
    calls.map((call) => call.lane.id),
    ['nim-kimi', 'antigravity-hydrogen', 'nim-kimi'],
  );
});

test('a-rate-limit-packet-redacts-secrets-and-preserves-context', async () => {
  const { session, calls } = harness({
    'nim-kimi': [
      turn({
        text: 'Partial work.',
        failure: { ...failure('rate'), message: 'Rate limit reached nvapi-1234567890abcdef' },
      }),
    ],
    'zen-deepseek': [turn({ text: 'Finished.' })],
  });
  const result = await session.run();
  assert.equal(result.outcome, 'done');
  const packet = calls[1]?.prompt ?? '';
  assert.match(packet, /handoff: 1/u);
  assert.match(packet, /Partial work\./u);
  assert.doesNotMatch(packet, /nvapi-1234567890abcdef/u);
  assert.match(packet, /\[redacted\]/u);
});

test('a-stopped-turn-does-not-lower-the-lane-health', async () => {
  const { session, store } = harness({ 'nim-kimi': [turn({ failure: failure('stopped') })] });
  const result = await session.run();
  assert.equal(result.outcome, 'stopped');
  assert.equal(store.laneHealth('nim-kimi', MONDAY_10).health, 1);
});

test('a pre-aborted signal stops before any turn starts', async () => {
  const controller = new AbortController();
  controller.abort();
  const { session, calls } = harness({}, ['nim-kimi'], controller.signal);
  const result = await session.run();
  assert.equal(result.outcome, 'stopped');
  assert.equal(calls.length, 0);
});

test('the-default-policy-picks-a-fast-lane-before-slow-kimi', async () => {
  const { session, calls } = harness(
    { 'zen-deepseek': [turn({ text: 'Fixed fast.' })] },
    ['nim-kimi', 'zen-deepseek'],
    new AbortController().signal,
    DEFAULT_POLICY,
  );
  const result = await session.run();
  assert.equal(result.outcome, 'done');
  assert.equal(result.lane, 'zen-deepseek');
  assert.equal(calls[0]?.lane.id, 'zen-deepseek');
});
