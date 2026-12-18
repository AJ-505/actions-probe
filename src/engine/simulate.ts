import type { Bucket, Role } from '../catalog/lanes.ts';
import {
  route,
  type BucketState,
  type Decision,
  type LaneState,
  type Policy,
  type World,
} from './route.ts';
import { HOUR, MINUTE, nextReset } from './time.ts';

export type Outage = {
  readonly lane: string;
  readonly from: number;
  readonly to: number;
};

export type SimulationInput = {
  readonly policy: Policy;
  readonly world: Omit<World, 'bucketState' | 'laneState'>;
  readonly start: number;
  readonly hours: number;
  readonly outages: readonly Outage[];
  readonly readyLanes: readonly string[] | null;
};

export type SimulationStep = {
  readonly at: number;
  readonly role: Role;
  readonly lane: string | null;
  readonly quality: number;
  readonly switched: boolean;
  readonly decision: Decision;
  readonly used: Readonly<Record<string, number>>;
};

export type LaneTally = {
  readonly lane: string;
  readonly requests: number;
};

export type Simulation = {
  readonly steps: readonly SimulationStep[];
  readonly tally: readonly LaneTally[];
  readonly switches: number;
  readonly unserved: number;
  readonly meanQuality: number;
};

type Usage = { used: number; resetAt: number };

const ROLE_ORDER: readonly Role[] = ['plan', 'execute', 'review'];

export const hourPlan = (policy: Policy): readonly Role[] =>
  ROLE_ORDER.flatMap((role) => Array.from({ length: policy.pace[role] }, () => role));

const usageOf = (usage: Map<string, Usage>, bucket: Bucket, now: number): Usage => {
  const current = usage.get(bucket.id);
  if (current !== undefined && current.resetAt > now) return current;
  const fresh = { used: 0, resetAt: nextReset(bucket.window, now) };
  usage.set(bucket.id, fresh);
  return fresh;
};

const bucketStateAt =
  (buckets: readonly Bucket[], usage: Map<string, Usage>, now: number) =>
  (bucketId: string): BucketState => {
    const bucket = buckets.find((entry) => entry.id === bucketId);
    if (bucket === undefined) return { used: 0, spentUntil: null };
    const { used, resetAt } = usageOf(usage, bucket, now);
    const spent =
      bucket.capacity !== null &&
      bucket.window.kind !== 'minute' &&
      bucket.capacity - used < bucket.unitsPerRequest;
    return { used, spentUntil: spent ? resetAt : null };
  };

const laneStateAt =
  (input: SimulationInput, now: number) =>
  (laneId: string): LaneState => {
    const outage = input.outages.find(
      (entry) => entry.lane === laneId && entry.from <= now && now < entry.to,
    );
    const ready = input.readyLanes === null || input.readyLanes.includes(laneId);
    return {
      ready,
      why: ready ? 'ready' : 'not set up',
      health: 1,
      breakerUntil: outage === undefined ? null : outage.to,
    };
  };

const spend = (
  input: SimulationInput,
  usage: Map<string, Usage>,
  laneId: string,
  now: number,
): void => {
  const lane = input.world.lanes.find((entry) => entry.id === laneId);
  for (const bucket of input.world.buckets) {
    if (lane === undefined || !lane.buckets.includes(bucket.id)) continue;
    usageOf(usage, bucket, now).used += bucket.unitsPerRequest;
  }
};

const familyOf = (input: SimulationInput, laneId: string | null): string | null => {
  const lane = input.world.lanes.find((entry) => entry.id === laneId);
  return input.world.models.find((model) => model.id === lane?.model)?.family ?? null;
};

const snapshot = (input: SimulationInput, usage: Map<string, Usage>): Record<string, number> =>
  Object.fromEntries(
    input.world.buckets.map((bucket) => [bucket.id, usage.get(bucket.id)?.used ?? 0]),
  );

export const simulate = (input: SimulationInput): Simulation => {
  const plan = hourPlan(input.policy);
  const gap = HOUR / Math.max(1, plan.length);
  const total = Math.floor(input.hours * plan.length);
  const usage = new Map<string, Usage>();
  const steps: SimulationStep[] = [];
  let currentLane: string | null = null;
  let executor: string | null = null;
  let previousRole: Role | null = null;
  for (let index = 0; index < total; index += 1) {
    const at = input.start + Math.round((index * gap) / MINUTE) * MINUTE;
    const role = plan[index % plan.length] ?? 'execute';
    const world: World = {
      ...input.world,
      bucketState: bucketStateAt(input.world.buckets, usage, at),
      laneState: laneStateAt(input, at),
    };
    const decision = route(input.policy, world, {
      role,
      now: at,
      currentLane,
      midTask: role === previousRole,
      avoidFamily: role === 'review' ? familyOf(input, executor) : null,
    });
    const lane = decision.chosen?.lane ?? null;
    if (lane !== null) spend(input, usage, lane, at);
    if (role === 'execute' && lane !== null) executor = lane;
    steps.push({
      at,
      role,
      lane,
      quality: decision.chosen?.quality ?? 0,
      switched: lane !== null && currentLane !== null && lane !== currentLane,
      decision,
      used: snapshot(input, usage),
    });
    currentLane = lane ?? currentLane;
    previousRole = role;
  }
  const served = steps.filter((step) => step.lane !== null);
  const lanes = [...new Set(served.map((step) => step.lane ?? ''))];
  return {
    steps,
    tally: lanes.map((lane) => ({
      lane,
      requests: served.filter((step) => step.lane === lane).length,
    })),
    switches: steps.filter((step) => step.switched).length,
    unserved: steps.length - served.length,
    meanQuality: served.reduce((sum, step) => sum + step.quality, 0) / Math.max(1, served.length),
  };
};
