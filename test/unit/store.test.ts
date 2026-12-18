import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openStore, type Store } from '../../src/state/store.ts';

const fresh = (): Store => {
  const opened = openStore(':memory:');
  assert.ok(opened.ok);
  return opened.value;
};

test('bucket-use-sums-only-inside-the-window', () => {
  const store = fresh();
  store.recordUse('zen-free', 100, 1);
  store.recordUse('zen-free', 200, 1);
  store.recordUse('zen-free', 300, 0.5);
  store.recordUse('openrouter-free', 300, 1);
  assert.equal(store.usedSince('zen-free', 0), 2.5);
  assert.equal(store.usedSince('zen-free', 200), 1.5);
  assert.equal(store.usedSince('nim-rate', 0), 0);
});

test('a-spent-mark-expires-at-its-time', () => {
  const store = fresh();
  store.markSpent('zen-free', 1000);
  assert.equal(store.spentUntil('zen-free', 999), 1000);
  assert.equal(store.spentUntil('zen-free', 1000), null);
  store.markSpent('zen-free', 5000);
  assert.equal(store.spentUntil('zen-free', 1000), 5000);
});

test('health-falls-on-failure-and-recovers-on-success', () => {
  const store = fresh();
  assert.equal(store.laneHealth('nim-kimi', 0).health, 1);
  store.recordOutcome('nim-kimi', true);
  store.recordOutcome('nim-kimi', false);
  const after = store.laneHealth('nim-kimi', 0);
  assert.ok(Math.abs(after.health - 0.7) < 1e-9);
  assert.equal(after.calls, 2);
  store.recordOutcome('nim-kimi', true);
  assert.ok(store.laneHealth('nim-kimi', 0).health > 0.7);
});

test('a-breaker-is-open-only-until-its-time', () => {
  const store = fresh();
  store.openBreaker('nim-kimi', 500);
  assert.equal(store.laneHealth('nim-kimi', 400).breakerUntil, 500);
  assert.equal(store.laneHealth('nim-kimi', 500).breakerUntil, null);
});

test('the-journal-keeps-order-per-session', () => {
  const store = fresh();
  store.startSession({ id: 's1', task: 'fix it', cwd: '/tmp', startedAt: 1, status: 'running' });
  store.append({ session: 's1', at: 1, kind: 'task', lane: null, data: 'fix it' });
  store.append({ session: 's2', at: 2, kind: 'text', lane: 'nim-kimi', data: 'other' });
  store.append({ session: 's1', at: 3, kind: 'text', lane: 'nim-kimi', data: 'done' });
  store.finishSession('s1', 'done');
  assert.deepEqual(
    store.journal('s1').map((entry) => [entry.kind, entry.data]),
    [
      ['task', 'fix it'],
      ['text', 'done'],
    ],
  );
  assert.equal(store.sessions(5)[0]?.status, 'done');
});

test('a-first-failure-lowers-health-from-the-prior-not-to-zero', () => {
  const store = fresh();
  store.recordOutcome('nim-kimi', false);
  assert.ok(Math.abs(store.laneHealth('nim-kimi', 0).health - 0.7) < 1e-9);
});
