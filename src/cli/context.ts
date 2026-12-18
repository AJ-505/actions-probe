import type { Settings } from '../catalog/settings.ts';
import { err, ok, type Result } from '../core/result.ts';
import { policyFrom } from '../engine/policy.ts';
import type { Policy, World } from '../engine/route.ts';
import { checkedReadiness, currentReadiness, type LaneReadiness } from '../setup/readiness.ts';
import { loadCatalog, readSettings, type Catalog } from '../state/catalog.ts';
import { resolvePaths, type Paths } from '../state/paths.ts';
import { openStore, type Store } from '../state/store.ts';
import { worldFrom } from '../state/world.ts';
import { createUi, type Ui } from './ui.ts';

export type Context = {
  readonly ui: Ui;
  readonly env: NodeJS.ProcessEnv;
  readonly paths: Paths;
  readonly store: Store;
  readonly catalog: Catalog;
  readonly settings: Settings;
  readonly policy: Policy;
  readonly now: () => number;
  readonly readiness: (refresh?: boolean) => Readonly<Record<string, LaneReadiness>>;
  readonly world: (at?: number) => World;
};

export const openContext = (ui: Ui, env: NodeJS.ProcessEnv): Result<Context, string> => {
  const paths = resolvePaths(env);
  const catalog = loadCatalog(paths);
  if (!catalog.ok) return err(`the model catalog is broken: ${catalog.error}`);
  const settings = readSettings(paths);
  if (!settings.ok) return err(`the settings file is broken: ${settings.error}`);
  const store = openStore(paths.database);
  if (!store.ok) return store;
  const now = (): number =>
    env.FREECODE_NOW === undefined ? Date.now() : Date.parse(env.FREECODE_NOW);
  let readinessMemo: Readonly<Record<string, LaneReadiness>> | null = null;
  const readiness = (refresh = false): Readonly<Record<string, LaneReadiness>> => {
    if (readinessMemo !== null && !refresh) return readinessMemo;
    const lanes = catalog.value.lanes.lanes;
    readinessMemo = refresh
      ? checkedReadiness(paths.credentials, lanes)
      : currentReadiness(paths.credentials, lanes, now());
    return readinessMemo;
  };
  return ok({
    ui,
    env,
    paths,
    store: store.value,
    catalog: catalog.value,
    settings: settings.value,
    policy: policyFrom(settings.value),
    now,
    readiness,
    world: (at = now()) =>
      worldFrom({
        store: store.value,
        lanes: catalog.value.lanes,
        models: catalog.value.models.models,
        scores: catalog.value.scores,
        readiness: (laneId) => readiness()[laneId] ?? { ready: false, why: 'unknown lane' },
        now: at,
      }),
  });
};

export const withContext =
  (body: (context: Context, args: readonly string[]) => Promise<number> | number) =>
  async (args: readonly string[]): Promise<number> => {
    const ui = createUi(process.stdout, process.stderr, process.env);
    const context = openContext(ui, process.env);
    if (!context.ok) {
      ui.error(`freecode: ${context.error}`);
      return 1;
    }
    const code = await body(context.value, args);
    context.value.store.close();
    return code;
  };
