import { writeFileSync } from 'node:fs';
import { BUILTIN_CATALOG } from '../src/catalog/builtin.ts';
import type { ModelCatalog } from '../src/catalog/models.ts';
import type { Scoring } from '../src/catalog/scoring.ts';
import { scoreCatalog } from '../src/engine/score.ts';

const models = BUILTIN_CATALOG.models as ModelCatalog;
const scoring = BUILTIN_CATALOG.scoring as Scoring;
const scores = scoreCatalog(scoring, models.models);
const body = `import type { ModelScore } from '../engine/score.ts';

export const BUILTIN_SCORES: readonly ModelScore[] = ${JSON.stringify(scores, null, 2)};
`;
writeFileSync('src/state/builtin-scores.ts', body);
console.log(`wrote ${scores.length} scores`);
