import {
  array,
  enumOf,
  integer,
  literal,
  nullable,
  number,
  object,
  optional,
  string,
  refine,
  type Infer,
} from '../core/schema.ts';

export const MODEL_TIERS = ['S', 'A', 'low'] as const;

export type ModelTier = (typeof MODEL_TIERS)[number];

export const METRIC_IDS = [
  'arenaCoding',
  'toolUse',
  'webDev',
  'terminalBench',
  'frontierCode',
  'intelligenceIndex',
  'kiloBench',
  'openrouterTokensWeekly',
  'kiloCodeShare',
  'kiloReviewShare',
  'sentiment',
] as const;

export type MetricId = (typeof METRIC_IDS)[number];

export const METRIC_LABELS: Readonly<Record<MetricId, string>> = {
  arenaCoding: 'Arena coding Elo',
  toolUse: 'Arena tool use Elo',
  webDev: 'Arena WebDev Elo',
  terminalBench: 'Terminal-Bench 4.1 %',
  frontierCode: 'FrontierCode 2.0 %',
  intelligenceIndex: 'AA Intelligence Index',
  kiloBench: 'KiloBench %',
  openrouterTokensWeekly: 'OpenRouter tokens a week (T)',
  kiloCodeShare: 'Kilo code role share %',
  kiloReviewShare: 'Kilo review role share %',
  sentiment: 'Developer sentiment /10',
};

const slug = string({ min: 1, max: 80, pattern: /^[a-z0-9][a-z0-9.-]*$/u });
const metric = nullable(number({ min: 0 }));

const metricsSchema = object({
  arenaCoding: metric,
  toolUse: metric,
  webDev: metric,
  terminalBench: metric,
  frontierCode: metric,
  intelligenceIndex: metric,
  kiloBench: metric,
  openrouterTokensWeekly: metric,
  kiloCodeShare: metric,
  kiloReviewShare: metric,
  sentiment: metric,
});

const sourceSchema = object({
  metrics: array(enumOf(METRIC_IDS), { min: 1 }),
  url: string({ min: 1, max: 400 }),
  fetched: string({ pattern: /^\d{4}-\d{2}-\d{2}$/u }),
});

export const modelSchema = object({
  id: slug,
  name: string({ min: 1, max: 120 }),
  family: slug,
  tier: optional(enumOf(MODEL_TIERS)),
  contextTokens: nullable(integer({ min: 1 })),
  gate: number({ min: 0, max: 1 }),
  metrics: metricsSchema,
  bestRole: string({ max: 200 }),
  notes: string({ max: 1000 }),
  sources: array(sourceSchema),
});

const firstDuplicate = (ids: readonly string[]): number =>
  ids.findIndex((id, index) => ids.indexOf(id) !== index);

export const modelCatalogSchema = refine(
  object({
    version: literal(1),
    asOf: string({ pattern: /^\d{4}-\d{2}-\d{2}$/u }),
    frontierReference: object({ name: string({ min: 1 }), score: number({ min: 0, max: 100 }) }),
    models: array(modelSchema, { min: 1 }),
  }),
  (catalog) => {
    const index = firstDuplicate(catalog.models.map((model) => model.id));
    return index < 0 ? null : { path: `models.${index}.id`, message: 'repeats an earlier id' };
  },
);

export type Metrics = Infer<typeof metricsSchema>;
export type Model = Infer<typeof modelSchema>;
export type ModelCatalog = Infer<typeof modelCatalogSchema>;
