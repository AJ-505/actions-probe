import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { BUILTIN_CATALOG } from '../catalog/builtin.ts';
import { laneCatalogSchema, type LaneCatalog } from '../catalog/lanes.ts';
import { modelSchema, type Model, type ModelCatalog } from '../catalog/models.ts';
import type { Scoring } from '../catalog/scoring.ts';
import { DEFAULT_SETTINGS, settingsSchema, type Settings } from '../catalog/settings.ts';
import { err, ok, type Result } from '../core/result.ts';
import { array, object, literal, parseJsonAs, type Issue, type Schema } from '../core/schema.ts';
import { scoreCatalog, type ModelScore } from '../engine/score.ts';
import { BUILTIN_SCORES } from './builtin-scores.ts';
import type { Paths } from './paths.ts';

export type Catalog = {
  readonly models: ModelCatalog;
  readonly builtinIds: readonly string[];
  readonly userIds: readonly string[];
  readonly scoring: Scoring;
  readonly lanes: LaneCatalog;
  readonly scores: readonly ModelScore[];
};

const userModelsSchema = object({ version: literal(1), models: array(modelSchema) });

const explain = <T>(label: string, parsed: Result<T, Issue>): Result<T, string> =>
  parsed.ok ? parsed : err(`${label}: ${parsed.error.path || 'root'} ${parsed.error.message}`);

const readAs = <T>(schema: Schema<T>, path: string): Result<T, string> =>
  explain(path, parseJsonAs(schema, readFileSync(path, 'utf8')));

export const readUserModels = (paths: Paths): Result<readonly Model[], string> => {
  if (!existsSync(paths.userModels)) return ok([]);
  const parsed = readAs(userModelsSchema, paths.userModels);
  return parsed.ok ? ok(parsed.value.models) : parsed;
};

export const writeUserModels = (paths: Paths, models: readonly Model[]): void => {
  mkdirSync(dirname(paths.userModels), { recursive: true });
  writeFileSync(paths.userModels, `${JSON.stringify({ version: 1, models }, null, 2)}\n`);
};

const merge = (builtin: readonly Model[], user: readonly Model[]): Model[] => [
  ...builtin.filter((model) => !user.some((entry) => entry.id === model.id)),
  ...user,
];

const builtinModels = BUILTIN_CATALOG.models as ModelCatalog;
const builtinScoring = BUILTIN_CATALOG.scoring as Scoring;
const builtinLanes = BUILTIN_CATALOG.lanes as LaneCatalog;

export const loadCatalog = (paths: Paths): Result<Catalog, string> => {
  const lanes = existsSync(paths.userLanes)
    ? readAs(laneCatalogSchema, paths.userLanes)
    : ok(builtinLanes);
  if (!lanes.ok) return lanes;
  const user = readUserModels(paths);
  if (!user.ok) return user;
  const models = merge(builtinModels.models, user.value);
  return ok({
    models: { ...builtinModels, models },
    builtinIds: builtinModels.models.map((model) => model.id),
    userIds: user.value.map((model) => model.id),
    scoring: builtinScoring,
    lanes: lanes.value,
    scores: user.value.length === 0 ? BUILTIN_SCORES : scoreCatalog(builtinScoring, models),
  });
};

export const readSettings = (paths: Paths): Result<Settings, string> =>
  existsSync(paths.settings) ? readAs(settingsSchema, paths.settings) : ok(DEFAULT_SETTINGS);

export const writeSettings = (paths: Paths, settings: Settings): void => {
  mkdirSync(dirname(paths.settings), { recursive: true });
  writeFileSync(paths.settings, `${JSON.stringify(settings, null, 2)}\n`);
};
