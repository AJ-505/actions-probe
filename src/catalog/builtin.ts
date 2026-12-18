import lanes from '../../catalog/lanes.json' with { type: 'json' };
import models from '../../catalog/models.json' with { type: 'json' };
import scoring from '../../catalog/scoring.json' with { type: 'json' };

export type BuiltinCatalog = {
  readonly models: unknown;
  readonly scoring: unknown;
  readonly lanes: unknown;
};

export const BUILTIN_CATALOG: BuiltinCatalog = { models, scoring, lanes };
