import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  METRIC_IDS,
  METRIC_LABELS,
  modelSchema,
  type MetricId,
  type Model,
} from '../../catalog/models.ts';
import { err, ok, type Result } from '../../core/result.ts';
import { parseJsonAs } from '../../core/schema.ts';
import { scoreCatalog, type ModelScore } from '../../engine/score.ts';
import { readUserModels, writeUserModels } from '../../state/catalog.ts';
import type { Context } from '../context.ts';
import { COMMAND_USAGE } from '../usage.ts';
import { bar, fixed, table } from '../ui.ts';

const USAGE = COMMAND_USAGE.models ?? '';

const CONFIDENCE_STYLE = { high: 'green', med: 'yellow', low: 'red' } as const;

const listModels = (context: Context): number => {
  const { ui, catalog } = context;
  const ranked = catalog.scores.toSorted((one, other) => other.routable - one.routable);
  const modelOf = (id: string): Model | undefined =>
    catalog.models.models.find((model) => model.id === id);
  ui.line();
  table(
    ui,
    [
      { title: '#', align: 'right' },
      { title: 'model', max: 34 },
      { title: 'id', max: 32 },
      { title: 'tier' },
      { title: 'score', align: 'right' },
      { title: '' },
      { title: 'gate', align: 'right' },
      { title: 'routable', align: 'right' },
      { title: 'conf' },
      { title: 'from' },
    ],
    ranked.map((score, index) => {
      const model = modelOf(score.id);
      return [
        String(index + 1),
        model?.name ?? score.id,
        ui.paint('dim', score.id),
        model?.tier ?? 'low',
        fixed(score.score),
        ui.paint('cyan', bar(score.score, 12)),
        fixed(score.gate, 2),
        ui.paint('bold', fixed(score.routable)),
        ui.paint(CONFIDENCE_STYLE[score.confidence], score.confidence),
        catalog.userIds.includes(score.id) ? ui.paint('magenta', 'yours') : 'built-in',
      ];
    }),
  );
  ui.line();
  ui.line(
    `  ${ui.paint('dim', 'routable = score × gate. See one model: freecode models show <id>. See the scoring view in the TUI: /models')}`,
  );
  ui.line();
  return 0;
};

const renderScore = (context: Context, model: Model, score: ModelScore): void => {
  const { ui } = context;
  ui.line();
  ui.line(
    `  ${ui.paint('bold', model.name)}  ${ui.paint('dim', `${model.id} · family ${model.family}`)}`,
  );
  ui.line(`  ${ui.paint('dim', model.bestRole)}`);
  ui.line();
  for (const block of score.blocks) {
    const points = block.value * block.weight;
    const tag = block.imputed ? ui.paint('yellow', ' prior') : '';
    ui.line(
      `  ${block.id}  ${block.label.padEnd(28)} ${fixed(block.value).padStart(5)} × ${fixed(block.weight * 100, 0).padStart(2)}%  = ${ui.paint('bold', fixed(points).padStart(5))}  ${ui.paint('cyan', bar(block.value, 20))}${tag}`,
    );
    for (const part of block.parts) {
      const raw = part.raw === null ? ui.paint('dim', 'missing') : String(part.raw);
      const normalized = part.normalized === null ? '' : `→ ${fixed(part.normalized)}`;
      ui.line(
        `      ${ui.paint('dim', METRIC_LABELS[part.metric].padEnd(30))} ${raw.padStart(8)} ${normalized}`,
      );
    }
  }
  ui.line();
  ui.line(
    `  score ${ui.paint('bold', fixed(score.score))} × gate ${fixed(score.gate, 2)} = routable ${ui.paint('bold', fixed(score.routable))}  ·  ${score.measuredBlocks} of ${score.blocks.length} blocks measured  ·  confidence ${score.confidence}`,
  );
  ui.line();
};

const showModel = (context: Context, id: string | undefined): number => {
  const model = context.catalog.models.models.find((entry) => entry.id === id);
  const score = context.catalog.scores.find((entry) => entry.id === id);
  if (model === undefined || score === undefined) {
    context.ui.error(
      `freecode models show: no model ${id ?? '(missing id)'}. List them with: freecode models`,
    );
    return 1;
  }
  renderScore(context, model, score);
  return 0;
};

const metricPair = (text: string): Result<[MetricId, number], string> => {
  const [key = '', value = ''] = text.split('=');
  const metric = METRIC_IDS.find((id) => id === key);
  const number = Number(value);
  if (metric === undefined)
    return err(`unknown metric ${key}. Use one of: ${METRIC_IDS.join(', ')}`);
  if (value === '' || !Number.isFinite(number))
    return err(`metric ${key} needs a number, for example ${key}=1400`);
  return ok([metric, number]);
};

type AddFlags = {
  readonly file?: string;
  readonly id?: string;
  readonly name?: string;
  readonly family?: string;
  readonly tier?: string;
  readonly gate: string;
  readonly metric: readonly string[];
};

const modelFromFlags = (flags: AddFlags): Result<Model, string> => {
  if (flags.file !== undefined) {
    const parsed = parseJsonAs(modelSchema, readFileSync(flags.file, 'utf8'));
    return parsed.ok
      ? parsed
      : err(`${flags.file}: ${parsed.error.path || 'root'} ${parsed.error.message}`);
  }
  const metrics: Record<string, number | null> = Object.fromEntries(
    METRIC_IDS.map((id) => [id, null]),
  );
  for (const text of flags.metric) {
    const pair = metricPair(text);
    if (!pair.ok) return pair;
    metrics[pair.value[0]] = pair.value[1];
  }
  const candidate = {
    id: flags.id,
    name: flags.name,
    family: flags.family,
    tier: flags.tier ?? 'low',
    contextTokens: null,
    gate: Number(flags.gate),
    metrics,
    bestRole: 'added by you',
    notes: '',
    sources: [],
  };
  const parsed = modelSchema.parse(candidate);
  return parsed.ok ? parsed : err(`${parsed.error.path || 'model'} ${parsed.error.message}`);
};

const addModel = (context: Context, flags: AddFlags): number => {
  const model = modelFromFlags(flags);
  if (!model.ok) {
    context.ui.error(`freecode models add: ${model.error}\n\n${USAGE}`);
    return 2;
  }
  const user = readUserModels(context.paths);
  if (!user.ok) {
    context.ui.error(`freecode models add: ${user.error}`);
    return 1;
  }
  const models = [...user.value.filter((entry) => entry.id !== model.value.id), model.value];
  writeUserModels(context.paths, models);
  const merged = [
    ...context.catalog.models.models.filter((entry) => entry.id !== model.value.id),
    model.value,
  ];
  const scores = scoreCatalog(context.catalog.scoring, merged).toSorted(
    (one, other) => other.routable - one.routable,
  );
  const rank = scores.findIndex((score) => score.id === model.value.id);
  const score = scores[rank];
  if (score !== undefined) renderScore(context, model.value, score);
  context.ui.line(`  Saved to ${context.paths.userModels}. Rank ${rank + 1} of ${scores.length}.`);
  context.ui.line(
    `  ${context.ui.paint('dim', 'A lane must name this model before freecode can route to it.')}`,
  );
  context.ui.line();
  return 0;
};

const removeModel = (context: Context, id: string | undefined): number => {
  const user = readUserModels(context.paths);
  if (!user.ok) {
    context.ui.error(`freecode models remove: ${user.error}`);
    return 1;
  }
  if (id === undefined || !user.value.some((model) => model.id === id)) {
    const note = context.catalog.builtinIds.includes(id ?? '')
      ? ' It is built in, and you can only remove models you added.'
      : '';
    context.ui.error(
      `freecode models remove: you did not add a model ${id ?? '(missing id)'}.${note}`,
    );
    return 1;
  }
  writeUserModels(
    context.paths,
    user.value.filter((model) => model.id !== id),
  );
  context.ui.line(`Removed ${id}.`);
  return 0;
};

export const modelsCommand = (context: Context, args: readonly string[]): number => {
  const { values, positionals } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: {
      file: { type: 'string' },
      id: { type: 'string' },
      name: { type: 'string' },
      family: { type: 'string' },
      tier: { type: 'string', default: 'low' },
      gate: { type: 'string', default: '1' },
      metric: { type: 'string', multiple: true, default: [] },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  const [action = 'list', id] = positionals;
  if (values.help) {
    context.ui.write(USAGE);
    return 0;
  }
  if (action === 'list') return listModels(context);
  if (action === 'show') return showModel(context, id);
  if (action === 'add') return addModel(context, values);
  if (action === 'remove') return removeModel(context, id);
  context.ui.error(`freecode models: unknown action ${action}\n\n${USAGE}`);
  return 2;
};
