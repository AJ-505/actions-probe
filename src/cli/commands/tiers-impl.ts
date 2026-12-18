import { route, speedPenalty, tierOfModel } from '../../engine/route.ts';
import { TIER_NOTE, TIER_ORDER, TIER_TITLES } from '../../engine/tier.ts';
import type { Context } from '../context.ts';
import { COMMAND_USAGE } from '../usage.ts';
import { fixed, table } from '../ui.ts';

export const tiersCommand = (context: Context, args: readonly string[]): number => {
  const { ui } = context;
  if (args.includes('--help') || args.includes('-h')) {
    ui.write(COMMAND_USAGE.tiers ?? '');
    return 0;
  }
  const readiness = context.readiness();
  const scores = new Map(context.catalog.scores.map((score) => [score.id, score]));
  const models = new Map(context.catalog.models.models.map((model) => [model.id, model]));
  const policy = context.policy;
  const now = context.now();
  const decision = route(policy, context.world(now), {
    role: 'execute',
    now,
    currentLane: null,
    midTask: false,
    avoidFamily: null,
  });
  ui.line();
  ui.line(
    `  ${ui.paint('bold', 'freecode tiers')}  ${ui.paint('dim', `speedWeight ${fixed(policy.speedWeight, 0)} · default execute pick: ${decision.chosen?.label ?? 'no lane'}`)}`,
  );
  ui.line(
    `  ${ui.paint('dim', `Tier bonus: S +100, A +50, low +0 · role floors use base + tier bonus · V = (base + tier bonus) × H − bucket price − switch cost − speed penalty`)}`,
  );
  ui.line(
    `  ${ui.paint('dim', 'speed penalty = speedWeight × (1 − lane.speed). Speed breaks ties inside a tier.')}`,
  );
  ui.line();
  for (const tier of TIER_ORDER) {
    const rows = context.catalog.lanes.lanes
      .map((lane) => {
        const model = models.get(lane.model);
        const score = scores.get(lane.model);
        const base = score?.routable ?? 0;
        const bonus = policy.tierBonuses[tierOfModel(model)];
        const penalty = speedPenalty(policy, lane);
        return {
          lane,
          base,
          bonus,
          penalty,
          effective: base + bonus - penalty,
          tier: tierOfModel(model),
        };
      })
      .filter((row) => row.tier === tier)
      .toSorted((left, right) => right.effective - left.effective);
    if (rows.length === 0) continue;
    ui.line(`  ${ui.paint('bold', TIER_TITLES[tier])}`);
    table(
      ui,
      [
        { title: '' },
        { title: 'lane', max: 20 },
        { title: 'label', max: 36 },
        { title: 'roles', max: 20 },
        { title: 'base', align: 'right' },
        { title: 'bonus', align: 'right' },
        { title: 'speed', align: 'right' },
        { title: 'penalty', align: 'right' },
        { title: 'score', align: 'right' },
        { title: 'why not ready', max: 34 },
      ],
      rows.map((row) => {
        const state = readiness[row.lane.id] ?? { ready: false, why: 'unknown' };
        return [
          state.ready ? ui.paint('green', '●') : ui.paint('red', '○'),
          row.lane.id,
          row.lane.label,
          row.lane.roles.join(','),
          fixed(row.base),
          fixed(row.bonus, 0),
          fixed(row.lane.speed, 2),
          fixed(row.penalty),
          fixed(row.effective),
          state.ready ? '' : ui.paint('dim', state.why),
        ];
      }),
    );
    ui.line();
  }
  ui.line(`  ${ui.paint('dim', TIER_NOTE)}`);
  ui.line(
    `  ${ui.paint('dim', 'S = Claude Sonnet 5.5, GLM 5.4, Kimi K3.1 Pro, DeepSeek V4.1 Flash · A = Grok 4.7, Gemini 3.8 Flash, Qwen 3.8 · low = Gemini 4 Hydrogen and all others.')}`,
  );
  ui.line(
    `  ${ui.paint('dim', 'Set "speedWeight": 0 in settings.json to rank only by tier and base quality.')}`,
  );
  ui.line(
    `  ${ui.paint('dim', `Lanes ready: ${context.catalog.lanes.lanes.filter((lane) => readiness[lane.id]?.ready === true).length}/${context.catalog.lanes.lanes.length}`)}`,
  );
  ui.line();
  return 0;
};
