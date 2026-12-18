import { parseArgs } from 'node:util';
import { HOUR } from '../../engine/time.ts';
import { hourPlan, simulate, type Outage, type Simulation } from '../../engine/simulate.ts';
import { err, ok, type Result } from '../../core/result.ts';
import type { Context } from '../context.ts';
import { COMMAND_USAGE } from '../usage.ts';
import { bar, fixed, table } from '../ui.ts';
import { stamp } from './route-impl.ts';

const MARKS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PAINTS = ['cyan', 'green', 'magenta', 'yellow', 'blue', 'red', 'white'] as const;

const dayStart = (at: number, hour: number): number => {
  const date = new Date(at);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), hour);
};

const clockOn = (day: number, text: string): number | null => {
  const match = /^(\d{1,2}):(\d{2})$/u.exec(text);
  if (match === null) return null;
  return day + Number(match[1]) * HOUR + Number(match[2]) * 60_000;
};

export const parseOutage = (day: number, text: string): Result<Outage, string> => {
  const [lane = '', span = ''] = text.split('@');
  const [from = '', to = ''] = span.split('-');
  const start = clockOn(day, from);
  const end = clockOn(day, to);
  if (lane === '' || start === null || end === null || end <= start) {
    return err(
      `--outage ${text} must look like <lane>@HH:MM-HH:MM, for example nim-kimi@11:00-13:00`,
    );
  }
  return ok({ lane, from: start, to: end });
};

const renderTimeline = (
  context: Context,
  result: Simulation,
  marks: ReadonlyMap<string, string>,
): void => {
  const { ui } = context;
  const perHour = Math.max(1, hourPlan(context.policy).length);
  const paintOf = (lane: string): (typeof PAINTS)[number] =>
    PAINTS[[...marks.keys()].indexOf(lane) % PAINTS.length] ?? 'white';
  for (let start = 0; start < result.steps.length; start += perHour) {
    const hour = result.steps.slice(start, start + perHour);
    const first = hour[0];
    if (first === undefined) continue;
    const cells = hour
      .map((step) =>
        step.lane === null
          ? ui.paint('red', '·')
          : ui.paint(paintOf(step.lane), marks.get(step.lane) ?? '?'),
      )
      .join('');
    const switches = hour.filter((step) => step.switched).length;
    ui.line(
      `  ${new Date(first.at).toISOString().slice(11, 16)}  ${cells}  ${ui.paint('dim', switches === 0 ? '' : `${switches} switch`)}`,
    );
  }
};

export const simCommand = (context: Context, args: readonly string[]): number => {
  const { values } = parseArgs({
    args: [...args],
    options: {
      start: { type: 'string', default: '09:00' },
      hours: { type: 'string', default: '8' },
      outage: { type: 'string', multiple: true, default: [] },
      'all-ready': { type: 'boolean', default: false },
      supervised: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    context.ui.write(COMMAND_USAGE.sim ?? '');
    return 0;
  }
  const day = dayStart(context.now(), 0);
  const start = clockOn(day, values.start);
  const hours = Number(values.hours);
  if (start === null || !Number.isFinite(hours) || hours <= 0 || hours > 168) {
    context.ui.error('freecode sim: --start must be HH:MM and --hours a number from 1 to 168');
    return 2;
  }
  const outages: Outage[] = [];
  for (const text of values.outage) {
    const outage = parseOutage(day, text);
    if (!outage.ok) {
      context.ui.error(`freecode sim: ${outage.error}`);
      return 2;
    }
    if (!context.catalog.lanes.lanes.some((lane) => lane.id === outage.value.lane)) {
      const known = context.catalog.lanes.lanes.map((lane) => lane.id).join(', ');
      context.ui.error(`freecode sim: no lane ${outage.value.lane}. Lanes: ${known}`);
      return 2;
    }
    outages.push(outage.value);
  }
  const policy = values.supervised ? { ...context.policy, supervised: true } : context.policy;
  const { lanes, buckets } = context.catalog.lanes;
  const readiness = context.readiness();
  const result = simulate({
    policy,
    world: {
      lanes,
      buckets,
      models: context.catalog.models.models,
      scores: context.catalog.scores,
    },
    start,
    hours,
    outages,
    readyLanes: values['all-ready']
      ? null
      : lanes.filter((lane) => readiness[lane.id]?.ready === true).map((lane) => lane.id),
  });
  const used = [
    ...new Set(result.steps.flatMap((step) => (step.lane === null ? [] : [step.lane]))),
  ];
  const marks = new Map(used.map((lane, index) => [lane, MARKS[index] ?? '?']));
  const { ui } = context;
  ui.line();
  ui.line(
    `  ${ui.paint('bold', 'freecode sim')}  ${stamp(start)} for ${hours} h · ${hourPlan(policy).length} requests an hour · ${policy.supervised ? 'supervised' : 'unattended'}`,
  );
  ui.line();
  renderTimeline(context, result, marks);
  ui.line();
  const total = Math.max(1, result.steps.length);
  table(
    ui,
    [
      { title: '' },
      { title: 'lane', max: 40 },
      { title: 'requests', align: 'right' },
      { title: 'share' },
    ],
    result.tally.map((entry) => [
      marks.get(entry.lane) ?? '?',
      lanes.find((lane) => lane.id === entry.lane)?.label ?? entry.lane,
      String(entry.requests),
      `${bar((entry.requests / total) * 100, 20)} ${fixed((entry.requests / total) * 100, 0)}%`,
    ]),
  );
  ui.line();
  const unserved =
    result.unserved === 0 ? ui.paint('green', '0') : ui.paint('red', String(result.unserved));
  ui.line(
    `  mean quality ${ui.paint('bold', fixed(result.meanQuality))} · switches ${result.switches} · unserved ${unserved} of ${result.steps.length}`,
  );
  ui.line();
  return 0;
};
