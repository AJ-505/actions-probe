import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as fc from 'fast-check';
import { BUILTIN_CATALOG } from '../../src/catalog/builtin.ts';
import { laneCatalogSchema, type Bucket } from '../../src/catalog/lanes.ts';
import { parseJsonAs } from '../../src/core/schema.ts';
import { modelCatalogSchema, type Model, type ModelTier } from '../../src/catalog/models.ts';
import { scoringSchema } from '../../src/catalog/scoring.ts';
import { scoreCatalog, type ModelScore } from '../../src/engine/score.ts';
import {
  DEFAULT_POLICY,
  priceBucket,
  route,
  type BucketState,
  type Candidate,
  type LaneState,
  type RouteRequest,
  type World,
} from '../../src/engine/route.ts';

const QUALITY_POLICY = {
  ...DEFAULT_POLICY,
  speedWeight: 0,
  tierBonuses: { S: 0, A: 0, low: 0 },
};

const parsed = parseJsonAs(laneCatalogSchema, readFileSync('catalog/lanes.json', 'utf8'));
assert.ok(parsed.ok);
const lanes = parsed.value;

const MONDAY = Date.UTC(2026, 11, 14);
const at = (hours: number, minutes = 0): number => MONDAY + hours * 3_600_000 + minutes * 60_000;

const model = (
  id: string,
  family: string,
  metrics: Partial<Model['metrics']> = {},
  tier: ModelTier = 'low',
): Model => ({
  id,
  name: id,
  family,
  tier,
  contextTokens: null,
  gate: 1,
  metrics: {
    arenaCoding: null,
    toolUse: null,
    webDev: null,
    terminalBench: null,
    frontierCode: null,
    intelligenceIndex: null,
    kiloBench: null,
    openrouterTokensWeekly: null,
    kiloCodeShare: null,
    kiloReviewShare: null,
    sentiment: null,
    ...metrics,
  },
  bestRole: '',
  notes: '',
  sources: [],
});

const score = (id: string, routable: number): ModelScore => ({
  id,
  score: routable,
  gate: 1,
  routable,
  measuredBlocks: 5,
  confidence: 'high',
  blocks: [],
});

const MODELS = [
  model('gemini-4-hydrogen', 'gemini', {}, 'low'),
  model('kimi-k3.1-pro', 'kimi', {}, 'S'),
  model('deepseek-v4.1-flash', 'deepseek', {}, 'S'),
  model('muse-ember-1.1', 'muse', {}, 'low'),
  model('gemini-3.8-flash', 'gemini', {}, 'A'),
  model('glm-5.3', 'glm', {}, 'A'),
];
const SCORES = [
  score('gemini-4-hydrogen', 71.6),
  score('kimi-k3.1-pro', 70.6),
  score('deepseek-v4.1-flash', 66.1),
  score('muse-ember-1.1', 61.3),
  score('gemini-3.8-flash', 55.9),
  score('glm-5.3', 50),
];

type Setup = {
  readonly used?: Readonly<Record<string, number>>;
  readonly health?: Readonly<Record<string, number>>;
  readonly breaker?: Readonly<Record<string, number>>;
};

const world = (setup: Setup = {}): World => ({
  lanes: lanes.lanes,
  buckets: lanes.buckets,
  models: MODELS,
  scores: SCORES,
  bucketState: (bucketId): BucketState => ({ used: setup.used?.[bucketId] ?? 0, spentUntil: null }),
  laneState: (laneId): LaneState => ({
    ready: true,
    why: 'ready',
    health: setup.health?.[laneId] ?? 1,
    breakerUntil: setup.breaker?.[laneId] ?? null,
  }),
});

const request = (overrides: Partial<RouteRequest>): RouteRequest => ({
  role: 'execute',
  now: at(9),
  currentLane: null,
  midTask: false,
  avoidFamily: null,
  ...overrides,
});

const candidate = (candidates: readonly Candidate[], lane: string): Candidate => {
  const found = candidates.find((entry) => entry.lane === lane);
  assert.ok(found, `no candidate ${lane}`);
  return found;
};

const close = (actual: number, expected: number, tolerance = 0.1): void =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} is not within ${tolerance} of ${expected}`,
  );

test('monday-0900-plan-goes-to-antigravity-and-prices-the-tiny-gemini-bucket-out', () => {
  const decision = route(QUALITY_POLICY, world(), request({ role: 'plan' }));
  assert.equal(decision.chosen?.lane, 'antigravity-hydrogen');
  const weekly = candidate(decision.candidates, 'antigravity-hydrogen');
  close(weekly.prices[0]?.pressure ?? 0, 0.768, 0.01);
  close(weekly.value, 71.6);
  const daily = candidate(decision.candidates, 'gemini-hydrogen');
  close(daily.prices[0]?.pressure ?? 0, 2.4, 0.01);
  close(daily.value, -5.6, 0.2);
  close(candidate(decision.candidates, 'nim-kimi').value, 70.6);
});

test('monday-0920-execute-leaves-the-weekly-bucket-and-picks-kimi', () => {
  const decision = route(
    QUALITY_POLICY,
    world({ health: { 'nim-kimi': 0.95 } }),
    request({ now: at(9, 20), currentLane: 'antigravity-hydrogen' }),
  );
  assert.equal(decision.chosen?.lane, 'nim-kimi');
  close(decision.chosen?.value ?? 0, 62.07);
  const weekly = candidate(decision.candidates, 'antigravity-hydrogen');
  assert.ok((weekly.prices[0]?.pressure ?? 0) > 5);
  assert.ok(weekly.value < 0);
  const zen = candidate(decision.candidates, 'zen-deepseek');
  assert.equal(zen.switchCost, 5);
  close(zen.prices[0]?.pressure ?? 0, 1.4, 0.02);
});

test('monday-1100-open-breaker-hands-off-to-zen-deepseek', () => {
  const decision = route(
    QUALITY_POLICY,
    world({ breaker: { 'nim-kimi': at(12) } }),
    request({ now: at(11), currentLane: 'nim-kimi' }),
  );
  assert.equal(decision.chosen?.lane, 'zen-deepseek');
  close(decision.chosen?.value ?? 0, 60.0, 0.1);
  assert.match(
    candidate(decision.candidates, 'nim-kimi').rejected ?? '',
    /breaker open until 12:00/u,
  );
  assert.ok(
    candidate(decision.candidates, 'openrouter-glm53').value < (decision.chosen?.value ?? 0),
  );
});

test('monday-1200-hysteresis-keeps-zen-when-kimi-recovers', () => {
  const decision = route(
    QUALITY_POLICY,
    world({ used: { 'zen-free': 40 }, health: { 'nim-kimi': 0.9 } }),
    request({ now: at(12), currentLane: 'zen-deepseek', midTask: true }),
  );
  assert.equal(decision.chosen?.lane, 'zen-deepseek');
  close(decision.chosen?.value ?? 0, 64.8);
  close(candidate(decision.candidates, 'nim-kimi').value, 70.6 * 0.9 - 11);
});

test('monday-1600-zen-pressure-jumps-and-the-router-hands-back-to-kimi', () => {
  const decision = route(
    QUALITY_POLICY,
    world({ used: { 'zen-free': 200 }, health: { 'nim-kimi': 0.9 } }),
    request({ now: at(16), currentLane: 'zen-deepseek' }),
  );
  const zen = candidate(decision.candidates, 'zen-deepseek');
  close(zen.prices[0]?.price ?? 0, 40.6, 0.2);
  close(zen.value, 25.5, 0.2);
  assert.equal(decision.chosen?.lane, 'nim-kimi');
  close(decision.chosen?.value ?? 0, 58.54);
  assert.equal(decision.stayed, false);
});

test('the-current-lane-stays-when-the-best-lane-wins-by-less-than-the-margin', () => {
  const decision = route(
    QUALITY_POLICY,
    world({ health: { 'nim-kimi': 1 } }),
    request({ now: at(10, 30), currentLane: 'zen-deepseek' }),
  );
  const zen = candidate(decision.candidates, 'zen-deepseek');
  const kimi = candidate(decision.candidates, 'nim-kimi');
  assert.ok(kimi.value > zen.value);
  assert.ok(kimi.value - zen.value <= QUALITY_POLICY.switching.margin);
  assert.equal(decision.chosen?.lane, 'zen-deepseek');
  assert.equal(decision.stayed, true);
});

test('review-never-picks-the-executor-family', () => {
  const decision = route(DEFAULT_POLICY, world(), request({ role: 'review', avoidFamily: 'kimi' }));
  assert.notEqual(decision.chosen?.lane, 'nim-kimi');
  assert.match(candidate(decision.candidates, 'nim-kimi').rejected ?? '', /same family/u);
});

test('a-spent-bucket-that-resets-after-the-max-wait-rules-the-lane-out', () => {
  const decision = route(
    DEFAULT_POLICY,
    world({ used: { 'zen-free': 219 } }),
    request({ now: at(10) }),
  );
  assert.match(
    candidate(decision.candidates, 'zen-deepseek').rejected ?? '',
    /zen-free is spent until 00:50/u,
  );
  assert.match(candidate(decision.candidates, 'zen-muse').rejected ?? '', /zen-free is spent/u);
});

test('policy-switches-rule-out-training-pinned-and-disabled-lanes', () => {
  const strict = { ...DEFAULT_POLICY, allowTraining: false, disabledLanes: ['zen-muse'] };
  const decision = route(strict, world(), request({}));
  assert.equal(
    candidate(decision.candidates, 'openrouter-glm53').rejected,
    'provider trains on prompts',
  );
  assert.equal(candidate(decision.candidates, 'zen-muse').rejected, 'lane is turned off');
  const pinned = route({ ...DEFAULT_POLICY, pinnedLane: 'zen-deepseek' }, world(), request({}));
  assert.equal(pinned.chosen?.lane, 'zen-deepseek');
});

test('unattended-execute-needs-a-floor-of-50-but-supervised-accepts-42', () => {
  const weakModels = MODELS.map((entry) => model(entry.id, entry.family, {}, 'low'));
  const weak = {
    ...world(),
    models: weakModels,
    scores: SCORES.map((entry) => score(entry.id, 45)),
  };
  assert.equal(route(DEFAULT_POLICY, weak, request({})).chosen, null);
  const supervised = route({ ...DEFAULT_POLICY, supervised: true }, weak, request({}));
  assert.notEqual(supervised.chosen, null);
});

test('role floors count the tier bonus so Qwen3.8 competes while Hydrogen stays below the floor', () => {
  const builtinModels = modelCatalogSchema.parse(BUILTIN_CATALOG.models);
  const builtinScoring = scoringSchema.parse(BUILTIN_CATALOG.scoring);
  assert.ok(builtinModels.ok && builtinScoring.ok);
  if (!builtinModels.ok || !builtinScoring.ok) return;
  const builtinScores = scoreCatalog(builtinScoring.value, builtinModels.value.models);
  const readyWorld: World = {
    lanes: lanes.lanes,
    buckets: lanes.buckets,
    models: builtinModels.value.models,
    scores: builtinScores,
    bucketState: () => ({ used: 0, spentUntil: null }),
    laneState: () => ({ ready: true, why: 'ready', health: 1, breakerUntil: null }),
  };
  const review = route(DEFAULT_POLICY, readyWorld, request({ role: 'review', now: at(10) }));
  const qwen = candidate(review.candidates, 'groq-qwen');
  const hydrogen = candidate(review.candidates, 'gemini-hydrogen');
  assert.equal(qwen.rejected, null);
  assert.match(hydrogen.rejected ?? '', /under the 50 floor/u);
  assert.ok(qwen.value > hydrogen.value);
  assert.ok(qwen.effectiveQuality > hydrogen.effectiveQuality);
  const plan = route(DEFAULT_POLICY, readyWorld, request({ role: 'plan', now: at(10) }));
  assert.notEqual(plan.chosen?.lane, 'antigravity-hydrogen');
  assert.match(
    candidate(plan.candidates, 'antigravity-hydrogen').rejected ?? '',
    /under the 65 floor/u,
  );
  const neutral = Date.UTC(2026, 11, 31, 18);
  const neutralReview = route(
    DEFAULT_POLICY,
    readyWorld,
    request({ role: 'review', now: neutral }),
  );
  const reviewOrder = neutralReview.candidates
    .filter(
      (entry) =>
        entry.rejected === null &&
        ['claude-sonnet-5.5', 'gemini-3.8-flash', 'qwen3.8-27b'].includes(entry.model),
    )
    .map((entry) => entry.model);
  assert.deepEqual(reviewOrder, ['claude-sonnet-5.5', 'gemini-3.8-flash', 'qwen3.8-27b']);
  const supervised = route(
    { ...DEFAULT_POLICY, supervised: true },
    readyWorld,
    request({ role: 'execute', now: neutral }),
  );
  const executeOrder = supervised.candidates
    .filter(
      (entry) =>
        entry.rejected === null &&
        ['grok-4.7', 'gemini-3.8-flash', 'qwen3.8-27b'].includes(entry.model),
    )
    .map((entry) => entry.model);
  assert.deepEqual(executeOrder, ['grok-4.7', 'gemini-3.8-flash', 'qwen3.8-27b']);
  assert.match(candidate(supervised.candidates, 'glm-5.4').rejected ?? '', /turned off/u);
});

test('unattended-execute-rules-out-weak-tool-use-and-sentiment', () => {
  const weakTools = MODELS.map((entry) => model(entry.id, entry.family, { toolUse: 900 }));
  const decision = route(DEFAULT_POLICY, { ...world(), models: weakTools }, request({}));
  assert.equal(decision.chosen, null);
  assert.match(candidate(decision.candidates, 'nim-kimi').rejected ?? '', /tool use 900/u);
});

test('default-interactive-execute-puts-fast-zen-ahead-of-slow-kimi', () => {
  const decision = route(DEFAULT_POLICY, world(), request({ now: at(10) }));
  assert.equal(decision.chosen?.lane, 'zen-deepseek');
  const zen = candidate(decision.candidates, 'zen-deepseek');
  const muse = candidate(decision.candidates, 'zen-muse');
  const kimi = candidate(decision.candidates, 'nim-kimi');
  const geminiFlash = candidate(decision.candidates, 'gemini-flash');
  close(zen.speedPenalty, 3, 0.001);
  close(muse.speedPenalty, 0, 0.001);
  close(kimi.speedPenalty, 13.5, 0.001);
  assert.equal(zen.tier, 'S');
  assert.equal(kimi.tier, 'S');
  assert.equal(geminiFlash.tier, 'A');
  assert.equal(muse.tier, 'low');
  assert.ok(kimi.value < zen.value);
  assert.ok(geminiFlash.value < kimi.value);
  assert.ok(muse.value < geminiFlash.value);
});

test('slow-kimi-is-a-fallback-after-fast-lanes-are-spent-or-unavailable', () => {
  const spentZen = route(
    DEFAULT_POLICY,
    world({ used: { 'zen-free': 219 } }),
    request({ now: at(10) }),
  );
  assert.equal(spentZen.chosen?.lane, 'nim-kimi');
  assert.match(
    candidate(spentZen.candidates, 'openrouter-glm53').rejected ?? '',
    /openrouter-free is spent|$/u,
  );
  const onlyKimi: World = {
    ...world(),
    laneState: (laneId) => ({
      ready: laneId === 'nim-kimi',
      why: laneId === 'nim-kimi' ? 'ready' : 'not set up',
      health: 1,
      breakerUntil: null,
    }),
  };
  const fallback = route(DEFAULT_POLICY, onlyKimi, request({ now: at(10) }));
  assert.equal(fallback.chosen?.lane, 'nim-kimi');
});

test('speed-weight-zero-restores-quality-first-order', () => {
  const decision = route(QUALITY_POLICY, world(), request({ now: at(10) }));
  assert.equal(decision.chosen?.lane, 'nim-kimi');
  assert.equal(candidate(decision.candidates, 'nim-kimi').speedPenalty, 0);
});

const zenBucket = (): Bucket => {
  const found = lanes.buckets.find((bucket) => bucket.id === 'zen-free');
  assert.ok(found);
  return found;
};

test('bucket-price-is-never-negative-and-never-falls-as-use-grows', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 218 }),
      fc.integer({ min: 0, max: 218 }),
      fc.integer({ min: 0, max: 7 * 24 * 60 }),
      (first, second, minutes) => {
        const now = MONDAY + minutes * 60_000;
        const price = (used: number): number =>
          priceBucket(DEFAULT_POLICY, zenBucket(), { used, spentUntil: null }, 'execute', now)
            .price;
        const [low, high] = first <= second ? [first, second] : [second, first];
        assert.ok(price(low) >= 0);
        assert.ok(price(high) >= price(low));
      },
    ),
  );
});

test('a-bucket-with-no-work-hours-left-before-reset-is-free', () => {
  const price = priceBucket(
    DEFAULT_POLICY,
    zenBucket(),
    { used: 210, spentUntil: null },
    'execute',
    at(18),
  );
  assert.equal(price.workHoursLeft, 0);
  assert.equal(price.price, 0);
});

test('the-chosen-lane-is-always-eligible-and-never-beaten-by-more-than-the-margin', () => {
  const laneIds = lanes.lanes.map((lane) => lane.id);
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 219 }),
      fc.double({ min: 0, max: 1, noNaN: true }),
      fc.option(fc.constantFrom(...laneIds), { nil: null }),
      fc.integer({ min: 0, max: 24 * 60 - 1 }),
      (used, health, currentLane, minutes) => {
        const decision = route(
          DEFAULT_POLICY,
          world({ used: { 'zen-free': used }, health: { 'nim-kimi': health } }),
          request({ now: MONDAY + minutes * 60_000, currentLane }),
        );
        const eligible = decision.candidates.filter((entry) => entry.rejected === null);
        if (decision.chosen === null) {
          assert.equal(eligible.length, 0);
          return;
        }
        assert.equal(decision.chosen.rejected, null);
        const best = Math.max(...eligible.map((entry) => entry.value));
        assert.ok(best - decision.chosen.value <= DEFAULT_POLICY.switching.margin + 1e-9);
      },
    ),
  );
});
