import type { LaneCatalog } from '../catalog/lanes.ts';
import type { Model } from '../catalog/models.ts';
import type { ModelScore } from '../engine/score.ts';
import type { LaneState, World } from '../engine/route.ts';
import { windowStart } from '../engine/time.ts';
import type { Store } from './store.ts';

export type Readiness = (laneId: string) => { readonly ready: boolean; readonly why: string };

export type WorldInput = {
  readonly store: Store;
  readonly lanes: LaneCatalog;
  readonly models: readonly Model[];
  readonly scores: readonly ModelScore[];
  readonly readiness: Readiness;
  readonly now: number;
};

export const worldFrom = (input: WorldInput): World => ({
  lanes: input.lanes.lanes,
  buckets: input.lanes.buckets,
  models: input.models,
  scores: input.scores,
  bucketState: (bucketId) => {
    const bucket = input.lanes.buckets.find((entry) => entry.id === bucketId);
    const from = bucket === undefined ? input.now : windowStart(bucket.window, input.now);
    return {
      used: input.store.usedSince(bucketId, from),
      spentUntil: input.store.spentUntil(bucketId, input.now),
    };
  },
  laneState: (laneId): LaneState => {
    const { health, breakerUntil } = input.store.laneHealth(laneId, input.now);
    return { ...input.readiness(laneId), health, breakerUntil };
  },
});
