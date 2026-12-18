import {
  array,
  enumOf,
  literal,
  number,
  object,
  string,
  variant,
  type Infer,
} from '../core/schema.ts';
import { METRIC_IDS } from './models.ts';

const transformSchema = variant('kind', {
  anchor: object({ kind: literal('anchor'), lo: number(), hi: number() }),
  percentile: object({ kind: literal('percentile') }),
  scale: object({ kind: literal('scale'), factor: number({ min: 0 }) }),
});

const partSchema = object({
  metric: enumOf(METRIC_IDS),
  weight: number({ min: 0 }),
  transform: transformSchema,
});

const blockSchema = object({
  id: string({ min: 1, max: 8 }),
  label: string({ min: 1, max: 80 }),
  weight: number({ min: 0 }),
  prior: number({ min: 0, max: 100 }),
  why: string({ max: 400 }),
  parts: array(partSchema, { min: 1 }),
});

export const scoringSchema = object({
  version: literal(1),
  blocks: array(blockSchema, { min: 1 }),
  confidence: object({ high: number({ min: 0 }), med: number({ min: 0 }) }),
});

export type Transform = Infer<typeof transformSchema>;
export type ScoringPart = Infer<typeof partSchema>;
export type ScoringBlock = Infer<typeof blockSchema>;
export type Scoring = Infer<typeof scoringSchema>;
