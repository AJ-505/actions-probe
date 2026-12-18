import { parseArgs } from 'node:util';
import { ROLES, type Bucket } from '../../catalog/lanes.ts';
import { priceBucket, route, type World } from '../../engine/route.ts';
import type { Context } from '../context.ts';
import { COMMAND_USAGE } from '../usage.ts';
import { bar, fixed, table, until } from '../ui.ts';
import { stamp } from './route-impl.ts';

const capLabel = (bucket: Bucket): string =>
  bucket.window.kind === 'minute' ? 'per-minute cap' : 'cap unknown';

const bucketCell = (
  context: Context,
  world: World,
  laneBuckets: readonly string[],
  at: number,
): string => {
  const priced = world.buckets
    .filter((bucket) => laneBuckets.includes(bucket.id))
    .map((bucket) => ({
      bucket,
      price: priceBucket(context.policy, bucket, world.bucketState(bucket.id), 'execute', at),
    }));
  const capped = priced
    .flatMap(({ bucket, price }) =>
      price.remaining === null || bucket.capacity === null || bucket.capacity === 0
        ? []
        : [{ bucket, price, left: (price.remaining / bucket.capacity) * 100 }],
    )
    .toSorted((one, other) => one.left - other.left);
  const tightest = capped[0];
  if (tightest === undefined) return priced[0] === undefined ? '-' : capLabel(priced[0].bucket);
  const { bucket, price, left } = tightest;
  return `${bar(left, 8)} ${fixed(price.remaining, 0)}/${fixed(bucket.capacity, 0)} · ${until(at, price.resetAt)}`;
};

export const statusCommand = (context: Context, args: readonly string[]): number => {
  const { values } = parseArgs({
    args: [...args],
    options: { at: { type: 'string' }, help: { type: 'boolean', short: 'h', default: false } },
  });
  if (values.help) {
    context.ui.write(COMMAND_USAGE.status ?? '');
    return 0;
  }
  const at = values.at === undefined ? context.now() : Date.parse(values.at);
  if (Number.isNaN(at)) {
    context.ui.error('freecode status: --at must be a date, for example 2026-12-14T16:00Z');
    return 2;
  }
  const { ui } = context;
  const world = context.world(at);
  ui.line();
  ui.line(
    `  ${ui.paint('bold', 'freecode status')}  ${stamp(at)} · ${context.policy.supervised ? 'supervised' : 'unattended'}`,
  );
  ui.line();
  const rows = world.lanes.map((lane) => {
    const state = world.laneState(lane.id);
    const breaker = state.breakerUntil !== null && state.breakerUntil > at;
    const health = breaker
      ? ui.paint('red', `open ${until(at, state.breakerUntil ?? at)}`)
      : fixed(state.health, 2);
    const ready = state.ready ? ui.paint('green', '●') : ui.paint('red', '○');
    return [
      ready,
      lane.label,
      lane.roles.join(' '),
      health,
      bucketCell(context, world, lane.buckets, at),
      state.ready ? '' : ui.paint('dim', state.why),
    ];
  });
  table(
    ui,
    [
      { title: '' },
      { title: 'lane', max: 40 },
      { title: 'roles', max: 28 },
      { title: 'health', align: 'right' },
      { title: 'bucket left · resets in', max: 34 },
      { title: 'why not ready', max: 60 },
    ],
    rows,
  );
  ui.line();
  ui.line(`  ${ui.paint('dim', 'pick for each role now')}`);
  for (const role of ROLES) {
    const decision = route(context.policy, world, {
      role,
      now: at,
      currentLane: null,
      midTask: false,
      avoidFamily: null,
    });
    const chosen = decision.chosen;
    const text =
      chosen === null
        ? ui.paint('yellow', 'no lane')
        : `${ui.paint('bold', chosen.label)}  V ${fixed(chosen.value)}`;
    ui.line(`  ${role.padEnd(8)} ${text}`);
  }
  ui.line();
  return 0;
};
