import { METRIC_IDS, type MetricId, type Model } from '../catalog/models.ts';
import type { Scoring, ScoringBlock, Transform } from '../catalog/scoring.ts';

export type PartScore = {
  readonly metric: MetricId;
  readonly raw: number | null;
  readonly normalized: number | null;
  readonly weight: number;
  readonly share: number;
};

export type BlockScore = {
  readonly id: string;
  readonly label: string;
  readonly weight: number;
  readonly value: number;
  readonly imputed: boolean;
  readonly parts: readonly PartScore[];
};

export type Confidence = 'high' | 'med' | 'low';

export type ModelScore = {
  readonly id: string;
  readonly score: number;
  readonly gate: number;
  readonly routable: number;
  readonly measuredBlocks: number;
  readonly confidence: Confidence;
  readonly blocks: readonly BlockScore[];
};

type Population = ReadonlyMap<MetricId, readonly number[]>;

const clamp = (value: number): number => Math.min(100, Math.max(0, value));

const percentile = (values: readonly number[], value: number): number => {
  const below = values.filter((other) => other < value).length;
  const equal = values.filter((other) => other === value).length;
  return ((below + equal / 2) / values.length) * 100;
};

const normalize = (transform: Transform, raw: number, population: readonly number[]): number => {
  switch (transform.kind) {
    case 'anchor':
      return clamp(((raw - transform.lo) / (transform.hi - transform.lo)) * 100);
    case 'percentile':
      return percentile(population, raw);
    case 'scale':
      return clamp(raw * transform.factor);
  }
};

const scoreBlock = (block: ScoringBlock, model: Model, population: Population): BlockScore => {
  const measured = block.parts.flatMap((part) => {
    const raw = model.metrics[part.metric];
    if (raw === null) return [];
    return [
      {
        part,
        raw,
        normalized: normalize(part.transform, raw, population.get(part.metric) ?? [raw]),
      },
    ];
  });
  const measuredWeight = measured.reduce((sum, entry) => sum + entry.part.weight, 0);
  const parts = block.parts.map((part) => {
    const entry = measured.find((candidate) => candidate.part === part);
    return {
      metric: part.metric,
      raw: entry?.raw ?? null,
      normalized: entry?.normalized ?? null,
      weight: part.weight,
      share: entry === undefined || measuredWeight === 0 ? 0 : part.weight / measuredWeight,
    };
  });
  const imputed = measuredWeight === 0;
  const value = imputed
    ? block.prior
    : parts.reduce((sum, part) => sum + (part.normalized ?? 0) * part.share, 0);
  return { id: block.id, label: block.label, weight: block.weight, value, imputed, parts };
};

const confidenceOf = (scoring: Scoring, measuredBlocks: number): Confidence => {
  if (measuredBlocks >= scoring.confidence.high) return 'high';
  if (measuredBlocks >= scoring.confidence.med) return 'med';
  return 'low';
};

export const populationOf = (models: readonly Model[]): Population =>
  new Map(
    METRIC_IDS.map((metric) => [
      metric,
      models.flatMap((model) => {
        const value = model.metrics[metric];
        return value === null ? [] : [value];
      }),
    ]),
  );

export const scoreModel = (scoring: Scoring, model: Model, population: Population): ModelScore => {
  const blocks = scoring.blocks.map((block) => scoreBlock(block, model, population));
  const totalWeight = blocks.reduce((sum, block) => sum + block.weight, 0);
  const score = blocks.reduce((sum, block) => sum + block.value * block.weight, 0) / totalWeight;
  const measuredBlocks = blocks.filter((block) => !block.imputed).length;
  return {
    id: model.id,
    score,
    gate: model.gate,
    routable: score * model.gate,
    measuredBlocks,
    confidence: confidenceOf(scoring, measuredBlocks),
    blocks,
  };
};

export const scoreCatalog = (scoring: Scoring, models: readonly Model[]): ModelScore[] => {
  const population = populationOf(models);
  return models
    .map((model) => scoreModel(scoring, model, population))
    .toSorted((left, right) => right.score - left.score);
};
