import { parseArgs } from 'node:util';
import { ROLES, type Role } from '../../catalog/lanes.ts';
import { route, type Candidate, type Decision } from '../../engine/route.ts';
import type { Context } from '../context.ts';
import { COMMAND_USAGE } from '../usage.ts';
import { fixed, table, until } from '../ui.ts';

const roleOf = (value: string | undefined): Role | null =>
  ROLES.find((role) => role === value) ?? null;

export const stamp = (at: number): string =>
  `${new Date(at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })} UTC`;

const priceOf = (candidate: Candidate): number =>
  candidate.prices.reduce((sum, price) => sum + price.price, 0);

export const renderDecision = (
  context: Context,
  decision: Decision,
  showRejected: boolean,
): void => {
  const { ui } = context;
  const eligible = decision.candidates.filter((candidate) => candidate.rejected === null);
  const rows = eligible.map((candidate, index) => {
    const chosen = candidate.lane === decision.chosen?.lane;
    const mark = chosen ? ui.paint('green', decision.stayed ? '◀ stays' : '◀ chosen') : '';
    return [
      String(index + 1),
      chosen ? ui.paint('bold', candidate.label) : candidate.label,
      candidate.tier,
      fixed(candidate.effectiveQuality),
      fixed(candidate.health, 2),
      fixed(candidate.speedPenalty),
      fixed(priceOf(candidate)),
      fixed(candidate.switchCost),
      chosen ? ui.paint('bold', fixed(candidate.value)) : fixed(candidate.value),
      mark,
    ];
  });
  if (rows.length > 0) {
    table(
      ui,
      [
        { title: '#', align: 'right' },
        { title: 'lane', max: 42 },
        { title: 'tier' },
        { title: 'Q', align: 'right' },
        { title: 'H', align: 'right' },
        { title: 'speed', align: 'right' },
        { title: 'price', align: 'right' },
        { title: 'switch', align: 'right' },
        { title: 'V', align: 'right' },
        { title: '' },
      ],
      rows,
    );
  } else {
    ui.line(`  ${ui.paint('yellow', `No lane can do ${decision.role} now.`)}`);
  }
  const rejected = decision.candidates.filter((candidate) => candidate.rejected !== null);
  if (showRejected && rejected.length > 0) {
    ui.line();
    ui.line(`  ${ui.paint('dim', 'ruled out')}`);
    for (const candidate of rejected) {
      ui.line(
        `  ${ui.paint('dim', '·')} ${candidate.label}  ${ui.paint('dim', candidate.rejected ?? '')}`,
      );
    }
  }
};

export const renderBuckets = (context: Context, decision: Decision): void => {
  const { ui } = context;
  const seen = new Set<string>();
  const rows: string[][] = [];
  for (const candidate of decision.candidates) {
    for (const price of candidate.prices) {
      if (seen.has(price.bucket)) continue;
      seen.add(price.bucket);
      const bucket = context.catalog.lanes.buckets.find((entry) => entry.id === price.bucket);
      const capacity = bucket?.capacity ?? null;
      rows.push([
        price.bucket,
        price.remaining === null
          ? capacity === null
            ? 'unknown cap'
            : 'per-minute cap'
          : `${fixed(price.remaining, 0)} of ${fixed(capacity, 0)}`,
        until(decision.at, price.resetAt),
        fixed(price.workHoursLeft),
        fixed(price.share),
        fixed(price.need),
        fixed(price.pressure, 2),
        fixed(price.price),
      ]);
    }
  }
  table(
    ui,
    [
      { title: 'bucket' },
      { title: 'left', align: 'right' },
      { title: 'resets in', align: 'right' },
      { title: 'work h', align: 'right' },
      { title: 'share/h', align: 'right' },
      { title: 'need/h', align: 'right' },
      { title: 'pressure', align: 'right' },
      { title: 'price', align: 'right' },
    ],
    rows,
  );
};

export const routeCommand = (context: Context, args: readonly string[]): number => {
  const { values } = parseArgs({
    args: [...args],
    options: {
      role: { type: 'string', default: 'execute' },
      at: { type: 'string' },
      current: { type: 'string' },
      mid: { type: 'boolean', default: false },
      supervised: { type: 'boolean', default: false },
      avoid: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    context.ui.write(COMMAND_USAGE.route ?? '');
    return 0;
  }
  const role = roleOf(values.role);
  if (role === null) {
    context.ui.error(`freecode route: --role must be one of ${ROLES.join(', ')}`);
    return 2;
  }
  const at = values.at === undefined ? context.now() : Date.parse(values.at);
  if (Number.isNaN(at)) {
    context.ui.error('freecode route: --at must be a date, for example 2026-12-14T16:00Z');
    return 2;
  }
  const policy = values.supervised ? { ...context.policy, supervised: true } : context.policy;
  const decision = route(policy, context.world(at), {
    role,
    now: at,
    currentLane: values.current ?? null,
    midTask: values.mid,
    avoidFamily: values.avoid ?? null,
  });
  const { ui } = context;
  ui.line();
  ui.line(
    `  ${ui.paint('bold', 'freecode route')}  ${role} · ${stamp(at)} · ${policy.supervised ? 'supervised' : 'unattended'}`,
  );
  ui.line(
    `  ${ui.paint('dim', 'V = (base + tier bonus) × H − bucket price − switch cost − speed penalty. Role floors use base + tier bonus. The highest V wins, unless the current lane is within 3 points.')}`,
  );
  ui.line();
  renderDecision(context, decision, true);
  ui.line();
  ui.line(`  ${ui.paint('dim', 'buckets')}`);
  renderBuckets(context, decision);
  ui.line();
  return decision.chosen === null ? 1 : 0;
};
