import type { Bucket, Lane, Role } from '../catalog/lanes.ts';
import type { Model, ModelTier } from '../catalog/models.ts';
import type { ModelScore } from './score.ts';
import { nextReset, workHoursBetween, type WorkCalendar } from './time.ts';
import { TIER_BONUS } from './tier.ts';

export type BucketState = {
  readonly used: number;
  readonly spentUntil: number | null;
};

export type LaneState = {
  readonly ready: boolean;
  readonly why: string;
  readonly health: number;
  readonly breakerUntil: number | null;
};

export type Policy = {
  readonly calendar: WorkCalendar;
  readonly pace: Readonly<Record<Role, number>>;
  readonly floors: Readonly<Record<Role, number>>;
  readonly supervisedFloor: number;
  readonly supervised: boolean;
  readonly price: { readonly base: number; readonly steepness: number; readonly cap: number };
  readonly switching: {
    readonly fixed: number;
    readonly boundaryLoss: number;
    readonly midTaskLoss: number;
    readonly margin: number;
  };
  readonly maxWaitMinutes: number;
  readonly speedWeight: number;
  readonly tierBonuses: Readonly<Record<ModelTier, number>>;
  readonly allowTraining: boolean;
  readonly allowGrey: boolean;
  readonly disabledLanes: readonly string[];
  readonly pinnedLane: string | null;
};

export type World = {
  readonly lanes: readonly Lane[];
  readonly buckets: readonly Bucket[];
  readonly models: readonly Model[];
  readonly scores: readonly ModelScore[];
  readonly bucketState: (bucketId: string) => BucketState;
  readonly laneState: (laneId: string) => LaneState;
};

export type RouteRequest = {
  readonly role: Role;
  readonly now: number;
  readonly currentLane: string | null;
  readonly midTask: boolean;
  readonly avoidFamily: string | null;
};

export type BucketPrice = {
  readonly bucket: string;
  readonly remaining: number | null;
  readonly resetAt: number;
  readonly workHoursLeft: number;
  readonly share: number | null;
  readonly need: number;
  readonly pressure: number | null;
  readonly price: number;
};

export type Candidate = {
  readonly lane: string;
  readonly label: string;
  readonly model: string;
  readonly quality: number;
  readonly health: number;
  readonly tier: ModelTier;
  readonly tierBonus: number;
  readonly effectiveQuality: number;
  readonly speed: number;
  readonly speedPenalty: number;
  readonly prices: readonly BucketPrice[];
  readonly switchCost: number;
  readonly value: number;
  readonly rejected: string | null;
};

export type Decision = {
  readonly role: Role;
  readonly at: number;
  readonly chosen: Candidate | null;
  readonly stayed: boolean;
  readonly candidates: readonly Candidate[];
};

export const DEFAULT_POLICY: Policy = {
  calendar: { days: [1, 2, 3, 4, 5], startHour: 9, endHour: 17, utcOffsetMinutes: 0 },
  pace: { plan: 6, execute: 40, review: 4, helper: 4 },
  floors: { plan: 65, execute: 50, review: 50, helper: 42 },
  supervisedFloor: 42,
  supervised: false,
  price: { base: 5, steepness: 2, cap: 999 },
  switching: { fixed: 3, boundaryLoss: 2, midTaskLoss: 8, margin: 3 },
  maxWaitMinutes: 2,
  speedWeight: 15,
  tierBonuses: TIER_BONUS,
  allowTraining: true,
  allowGrey: false,
  disabledLanes: [],
  pinnedLane: null,
};

const formatClock = (at: number): string => new Date(at).toISOString().slice(11, 16);

export const priceBucket = (
  policy: Policy,
  bucket: Bucket,
  state: BucketState,
  role: Role,
  now: number,
): BucketPrice => {
  const resetAt = nextReset(bucket.window, now);
  const spent = state.spentUntil !== null && state.spentUntil > now;
  const workHoursLeft = workHoursBetween(policy.calendar, now, resetAt);
  const need = policy.pace[role] * bucket.unitsPerRequest;
  const base = { bucket: bucket.id, resetAt, workHoursLeft, need };
  if (spent) return { ...base, remaining: 0, share: 0, pressure: null, price: 0 };
  if (bucket.capacity === null || bucket.window.kind === 'minute') {
    return { ...base, remaining: null, share: null, pressure: null, price: 0 };
  }
  const remaining = Math.max(0, bucket.capacity - state.used);
  if (workHoursLeft === 0) return { ...base, remaining, share: null, pressure: 0, price: 0 };
  const share = remaining / workHoursLeft;
  const pressure = share === 0 ? Number.POSITIVE_INFINITY : need / share;
  const growth = Math.exp(policy.price.steepness * (pressure - 1)) - 1;
  const price = Math.min(policy.price.cap, policy.price.base * Math.max(0, growth));
  return { ...base, remaining, share, pressure, price };
};

const floorFor = (policy: Policy, role: Role): number =>
  role === 'execute' && policy.supervised ? policy.supervisedFloor : policy.floors[role];

type Gate = {
  readonly policy: Policy;
  readonly request: RouteRequest;
  readonly lane: Lane;
  readonly model: Model | undefined;
  readonly score: ModelScore | undefined;
  readonly state: LaneState;
  readonly prices: readonly BucketPrice[];
};

const unattendedFlaw = (model: Model): string | null => {
  const { toolUse, sentiment } = model.metrics;
  if (toolUse !== null && toolUse < 1000) return `tool use ${toolUse} is under 1000`;
  if (sentiment !== null && sentiment < 6) return `sentiment ${sentiment} is under 6`;
  return null;
};

const spentBucket = (gate: Gate): BucketPrice | undefined =>
  gate.prices.find(
    (price) =>
      price.remaining !== null &&
      price.remaining < 1 &&
      price.resetAt - gate.request.now > gate.policy.maxWaitMinutes * 60_000,
  );

const rejection = (gate: Gate): string | null => {
  const { policy, request, lane, model, score, state } = gate;
  if (!lane.enabled || policy.disabledLanes.includes(lane.id)) return 'lane is turned off';
  if (policy.pinnedLane !== null && policy.pinnedLane !== lane.id) return 'another lane is pinned';
  if (!lane.roles.includes(request.role)) return `lane does not do ${request.role}`;
  if (model === undefined || score === undefined)
    return `model ${lane.model} is not in the catalog`;
  if (!state.ready) return state.why;
  if (lane.terms.trainsOnPrompts && !policy.allowTraining) return 'provider trains on prompts';
  if (lane.terms.grey && !policy.allowGrey) return 'terms are grey';
  if (state.breakerUntil !== null && state.breakerUntil > request.now) {
    return `breaker open until ${formatClock(state.breakerUntil)} UTC`;
  }
  if (request.avoidFamily !== null && model.family === request.avoidFamily) {
    return `same family as the executor (${model.family})`;
  }
  const floor = floorFor(policy, request.role);
  const quality = score.routable + policy.tierBonuses[tierOfModel(model)];
  if (quality < floor) return `quality ${quality.toFixed(1)} is under the ${floor} floor`;
  const flaw = request.role === 'execute' && !policy.supervised ? unattendedFlaw(model) : null;
  if (flaw !== null) return flaw;
  const spent = spentBucket(gate);
  if (spent !== undefined)
    return `bucket ${spent.bucket} is spent until ${formatClock(spent.resetAt)} UTC`;
  return null;
};

export const speedPenalty = (policy: Policy, lane: Lane): number =>
  policy.speedWeight * (1 - lane.speed);

export const tierOfModel = (model: Model | undefined): ModelTier => model?.tier ?? 'low';

const switchCost = (policy: Policy, request: RouteRequest, lane: Lane): number => {
  if (request.currentLane === null || request.currentLane === lane.id) return 0;
  const loss = request.midTask ? policy.switching.midTaskLoss : policy.switching.boundaryLoss;
  return policy.switching.fixed + loss;
};

type Lookup = {
  readonly models: ReadonlyMap<string, Model>;
  readonly scores: ReadonlyMap<string, ModelScore>;
  readonly buckets: ReadonlyMap<string, Bucket>;
};

const evaluate = (
  policy: Policy,
  world: World,
  request: RouteRequest,
  lane: Lane,
  lookup: Lookup,
  priceCache: Map<string, BucketPrice>,
): Candidate => {
  const model = lookup.models.get(lane.model);
  const score = lookup.scores.get(lane.model);
  const state = world.laneState(lane.id);
  const prices = lane.buckets.flatMap((bucketId) => {
    const bucket = lookup.buckets.get(bucketId);
    if (bucket === undefined) return [];
    let price = priceCache.get(bucketId);
    if (price === undefined) {
      price = priceBucket(policy, bucket, world.bucketState(bucketId), request.role, request.now);
      priceCache.set(bucketId, price);
    }
    return [price];
  });
  const quality = score?.routable ?? 0;
  const cost = switchCost(policy, request, lane);
  const penalty = speedPenalty(policy, lane);
  const tier = tierOfModel(model);
  const bonus = policy.tierBonuses[tier];
  const effectiveQuality = quality + bonus;
  const value =
    effectiveQuality * state.health -
    prices.reduce((sum, price) => sum + price.price, 0) -
    cost -
    penalty;
  return {
    lane: lane.id,
    label: lane.label,
    model: lane.model,
    quality,
    health: state.health,
    tier,
    tierBonus: bonus,
    effectiveQuality,
    speed: lane.speed,
    speedPenalty: penalty,
    prices,
    switchCost: cost,
    value,
    rejected: rejection({ policy, request, lane, model, score, state, prices }),
  };
};

const pick = (
  policy: Policy,
  request: RouteRequest,
  eligible: readonly Candidate[],
): { readonly chosen: Candidate | null; readonly stayed: boolean } => {
  const best = eligible[0] ?? null;
  const current = eligible.find((candidate) => candidate.lane === request.currentLane);
  if (best === null || current === undefined) return { chosen: best, stayed: false };
  const stays = best.value - current.value <= policy.switching.margin;
  return stays ? { chosen: current, stayed: true } : { chosen: best, stayed: false };
};

export const route = (policy: Policy, world: World, request: RouteRequest): Decision => {
  const lookup: Lookup = {
    models: new Map(world.models.map((model) => [model.id, model])),
    scores: new Map(world.scores.map((score) => [score.id, score])),
    buckets: new Map(world.buckets.map((bucket) => [bucket.id, bucket])),
  };
  const priceCache = new Map<string, BucketPrice>();
  const candidates = world.lanes
    .map((lane) => evaluate(policy, world, request, lane, lookup, priceCache))
    .toSorted((left, right) => right.value - left.value);
  const eligible = candidates.filter((candidate) => candidate.rejected === null);
  const { chosen, stayed } = pick(policy, request, eligible);
  return { role: request.role, at: request.now, chosen, stayed, candidates };
};
