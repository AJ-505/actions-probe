import {
  array,
  boolean,
  enumOf,
  integer,
  literal,
  nullable,
  number,
  object,
  optional,
  refine,
  string,
  variant,
  type Infer,
} from '../core/schema.ts';

export const ROLES = ['plan', 'execute', 'review', 'helper'] as const;
export type Role = (typeof ROLES)[number];

const slug = string({ min: 1, max: 80, pattern: /^[a-z0-9][a-z0-9.-]*$/u });
const clock = string({ pattern: /^([01]\d|2[0-3]):[0-5]\d$/u });

const windowSchema = variant('kind', {
  minute: object({ kind: literal('minute') }),
  daily: object({ kind: literal('daily'), resetUtc: clock }),
  weekly: object({
    kind: literal('weekly'),
    resetUtc: clock,
    weekday: integer({ min: 0, max: 6 }),
  }),
  rolling: object({ kind: literal('rolling'), hours: number({ min: 1, max: 720 }) }),
  monthly: object({ kind: literal('monthly') }),
});

const bucketSchema = object({
  id: slug,
  label: string({ min: 1, max: 120 }),
  unit: enumOf(['requests', 'tokens', 'percent'] as const),
  capacity: nullable(number({ min: 0 })),
  unitsPerRequest: number({ min: 0 }),
  window: windowSchema,
  confidence: enumOf(['measured', 'published', 'estimated', 'unknown'] as const),
  evidence: string({ max: 400 }),
});

const driverSchema = variant('kind', {
  opencode: object({ kind: literal('opencode'), model: string({ min: 3, max: 200 }) }),
  agy: object({ kind: literal('agy'), model: string({ min: 1, max: 200 }) }),
  acp: object({
    kind: literal('acp'),
    command: string({ min: 1, max: 80 }),
    args: array(string({ max: 200 })),
    model: optional(string({ max: 200 })),
  }),
});

const termsSchema = object({
  trainsOnPrompts: boolean(),
  needsAccount: boolean(),
  needsPhone: boolean(),
  grey: boolean(),
});

const laneSchema = object({
  id: slug,
  label: string({ min: 1, max: 120 }),
  model: slug,
  provider: slug,
  driver: driverSchema,
  roles: array(enumOf(ROLES), { min: 1 }),
  speed: number({ min: 0, max: 1 }),
  buckets: array(slug, { min: 1 }),
  terms: termsSchema,
  enabled: boolean(),
  notes: string({ max: 600 }),
});

const firstMissing = (wanted: readonly string[], known: readonly string[]): string | undefined =>
  wanted.find((id) => !known.includes(id));

export const laneCatalogSchema = refine(
  object({
    version: literal(1),
    buckets: array(bucketSchema, { min: 1 }),
    lanes: array(laneSchema, { min: 1 }),
  }),
  (catalog) => {
    const bucketIds = catalog.buckets.map((bucket) => bucket.id);
    for (const [index, lane] of catalog.lanes.entries()) {
      const missing = firstMissing(lane.buckets, bucketIds);
      if (missing !== undefined) {
        return { path: `lanes.${index}.buckets`, message: `names unknown bucket ${missing}` };
      }
    }
    return null;
  },
);

export type BucketWindow = Infer<typeof windowSchema>;
export type Bucket = Infer<typeof bucketSchema>;
export type LaneDriver = Infer<typeof driverSchema>;
export type LaneTerms = Infer<typeof termsSchema>;
export type Lane = Infer<typeof laneSchema>;
export type LaneCatalog = Infer<typeof laneCatalogSchema>;
