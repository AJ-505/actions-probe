import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as fc from 'fast-check';
import { modelCatalogSchema } from '../../src/catalog/models.ts';
import { scoringSchema } from '../../src/catalog/scoring.ts';
import {
  array,
  enumOf,
  nullable,
  number,
  object,
  parseJsonAs,
  record,
  string,
  unknown,
  type Schema,
} from '../../src/core/schema.ts';
import { populationOf, scoreCatalog, scoreModel } from '../../src/engine/score.ts';

const load = <T>(schema: Schema<T>, path: string): T => {
  const parsed = parseJsonAs(schema, readFileSync(path, 'utf8'));
  assert.ok(parsed.ok, parsed.ok ? '' : `${path}: ${parsed.error.path} ${parsed.error.message}`);
  return parsed.value;
};

const goldenSchema = object({
  source: string(),
  rows: array(
    object({
      id: string(),
      score: number(),
      n: number(),
      confidence: enumOf(['high', 'med', 'low'] as const),
      blocks: record(number()),
      imputed: record(unknown()),
      gate: number(),
      routable: nullable(number()),
    }),
  ),
});

const catalog = load(modelCatalogSchema, 'catalog/models.json');
const scoring = load(scoringSchema, 'catalog/scoring.json');
const golden = load(goldenSchema, 'test/fixtures/research-16-scores.json').rows;
const scores = scoreCatalog(scoring, catalog.models);

test('every-model-in-research-16-is-in-the-catalog', () => {
  assert.equal(catalog.models.length, 43);
  assert.deepEqual(
    golden.map((row) => row.id).toSorted(),
    catalog.models.map((model) => model.id).toSorted(),
  );
});

for (const row of golden) {
  test(`score-of-${row.id}-matches-research-16`, () => {
    const actual = scores.find((entry) => entry.id === row.id);
    assert.ok(actual);
    const tolerance = 0.15;
    assert.ok(
      Math.abs(actual.score - row.score) <= tolerance,
      `score ${actual.score.toFixed(2)} against ${row.score}`,
    );
    for (const block of actual.blocks) {
      const expected = row.blocks[block.id];
      assert.ok(expected !== undefined, `block ${block.id} is missing from the fixture`);
      assert.ok(
        Math.abs(block.value - expected) <= 0.25,
        `block ${block.id} ${block.value.toFixed(2)} against ${expected}`,
      );
    }
    assert.equal(actual.measuredBlocks, row.n);
    assert.equal(actual.confidence, row.confidence);
  });
}

test('a-better-metric-never-lowers-a-score', () => {
  const population = populationOf(catalog.models);
  const base = catalog.models.find((model) => model.id === 'deepseek-v4.1-flash');
  assert.ok(base);
  fc.assert(
    fc.property(
      fc.integer({ min: 800, max: 1500 }),
      fc.integer({ min: 0, max: 200 }),
      (arena, gain) => {
        const lower = scoreModel(
          scoring,
          { ...base, metrics: { ...base.metrics, arenaCoding: arena } },
          population,
        );
        const higher = scoreModel(
          scoring,
          { ...base, metrics: { ...base.metrics, arenaCoding: arena + gain } },
          population,
        );
        assert.ok(higher.score >= lower.score - 1e-9);
      },
    ),
  );
});

test('every-score-stays-between-0-and-100', () => {
  for (const entry of scores) {
    assert.ok(entry.score >= 0 && entry.score <= 100, entry.id);
    assert.ok(entry.routable <= entry.score + 1e-9, entry.id);
  }
});
