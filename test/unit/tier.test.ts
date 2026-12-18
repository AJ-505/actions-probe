import assert from 'node:assert/strict';
import { test } from 'node:test';
import { policyFrom } from '../../src/engine/policy.ts';
import { TIER_BONUS, TIER_ORDER } from '../../src/engine/tier.ts';
import { tierOfModel } from '../../src/engine/route.ts';
import { loadCatalog } from '../../src/state/catalog.ts';
import { resolvePaths } from '../../src/state/paths.ts';

const loaded = loadCatalog(resolvePaths({ HOME: '/nonexistent-freecode-home' }));
assert.ok(loaded.ok);

const tierFor = (modelId: string): string => {
  assert.ok(loaded.ok);
  const model = loaded.value.models.models.find((entry) => entry.id === modelId);
  assert.ok(model !== undefined);
  return tierOfModel(model);
};

test('the model tier list follows the user-validated ranking', () => {
  assert.deepEqual(TIER_ORDER, ['S', 'A', 'low']);
  assert.deepEqual(TIER_BONUS, { S: 100, A: 50, low: 0 });
  assert.equal(tierFor('claude-sonnet-5.5'), 'S');
  assert.equal(tierFor('glm-5.4'), 'S');
  assert.equal(tierFor('kimi-k3.1-pro'), 'S');
  assert.equal(tierFor('deepseek-v4.1-flash'), 'S');
  assert.equal(tierFor('grok-4.7'), 'A');
  assert.equal(tierFor('gemini-3.8-flash'), 'A');
  assert.equal(tierFor('qwen3.8-27b'), 'A');
  assert.equal(tierFor('gemini-4-hydrogen'), 'low');
  assert.equal(tierFor('muse-ember-1.1'), 'low');
});

test('the six-model user order is enforced by the rendered model scores', () => {
  assert.ok(loaded.ok);
  const order = [
    'claude-sonnet-5.5',
    'glm-5.4',
    'grok-4.7',
    'gemini-3.8-flash',
    'qwen3.8-27b',
    'gemini-4-hydrogen',
  ];
  const routable = (id: string): number => {
    const score = loaded.value.scores.find((entry) => entry.id === id);
    assert.ok(score !== undefined, `no score for ${id}`);
    return score.routable;
  };
  for (const [index, id] of order.entries()) {
    const next = order[index + 1];
    if (next === undefined) continue;
    assert.ok(routable(id) > routable(next), `${id} must rank above ${next}`);
  }
  assert.ok(routable('qwen3.8-27b') > routable('gemini-4-hydrogen'));
});

test('speedWeight in settings controls the speed penalty and defaults to 15', () => {
  const defaults = policyFrom({ version: 1 });
  assert.equal(defaults.speedWeight, 15);
  assert.deepEqual(defaults.tierBonuses, TIER_BONUS);
  assert.equal(policyFrom({ version: 1, speedWeight: 0 }).speedWeight, 0);
  assert.equal(policyFrom({ version: 1, speedWeight: 20 }).speedWeight, 20);
});
