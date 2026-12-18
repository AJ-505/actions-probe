import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILTIN_CATALOG } from '../../src/catalog/builtin.ts';
import { laneCatalogSchema } from '../../src/catalog/lanes.ts';
import { modelCatalogSchema } from '../../src/catalog/models.ts';
import { scoringSchema } from '../../src/catalog/scoring.ts';
import { scoreCatalog } from '../../src/engine/score.ts';
import { BUILTIN_SCORES } from '../../src/state/builtin-scores.ts';

test('the bundled catalog data passes every schema', () => {
  const models = modelCatalogSchema.parse(BUILTIN_CATALOG.models);
  const scoring = scoringSchema.parse(BUILTIN_CATALOG.scoring);
  const lanes = laneCatalogSchema.parse(BUILTIN_CATALOG.lanes);
  assert.ok(models.ok, models.ok ? '' : `${models.error.path} ${models.error.message}`);
  assert.ok(scoring.ok, scoring.ok ? '' : `${scoring.error.path} ${scoring.error.message}`);
  assert.ok(lanes.ok, lanes.ok ? '' : `${lanes.error.path} ${lanes.error.message}`);
  if (models.ok) assert.equal(models.value.models.length, 43);
  if (scoring.ok) assert.equal(scoring.value.blocks.length, 5);
  if (lanes.ok) assert.equal(lanes.value.lanes.length, 15);
});

test('the catalog includes GLM 5.4 and active Groq Qwen3.8 lanes', () => {
  const models = modelCatalogSchema.parse(BUILTIN_CATALOG.models);
  const lanes = laneCatalogSchema.parse(BUILTIN_CATALOG.lanes);
  assert.ok(models.ok && lanes.ok);
  if (!models.ok || !lanes.ok) return;
  const glmModel = models.value.models.find((model) => model.id === 'glm-5.4');
  assert.ok(glmModel !== undefined);
  const qwenModel = models.value.models.find((model) => model.id === 'qwen3.8-27b');
  assert.ok(qwenModel !== undefined);
  const glm = lanes.value.lanes.find((lane) => lane.id === 'glm-5.4');
  const qwen = lanes.value.lanes.find((lane) => lane.id === 'groq-qwen');
  assert.ok(glm !== undefined && qwen !== undefined);
  assert.equal(glm.model, 'glm-5.4');
  assert.equal(glm.enabled, false);
  assert.equal(qwen.model, 'qwen3.8-27b');
  assert.equal(qwen.provider, 'groq');
  assert.equal(qwen.enabled, true);
  assert.deepEqual(qwen.buckets, ['groq-free', 'groq-rate']);
  const daily = lanes.value.buckets.find((bucket) => bucket.id === 'groq-free');
  const minute = lanes.value.buckets.find((bucket) => bucket.id === 'groq-rate');
  assert.equal(daily?.capacity, 100);
  assert.equal(minute?.capacity, 10);
});

test('the precomputed built-in scores match the scoring engine', () => {
  const models = modelCatalogSchema.parse(BUILTIN_CATALOG.models);
  const scoring = scoringSchema.parse(BUILTIN_CATALOG.scoring);
  assert.ok(models.ok && scoring.ok);
  if (!models.ok || !scoring.ok) return;
  const computed = scoreCatalog(scoring.value, models.value.models);
  assert.deepEqual(BUILTIN_SCORES, computed);
});
