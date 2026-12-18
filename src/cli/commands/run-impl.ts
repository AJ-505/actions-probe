import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import type { DriverEvent } from '../../drivers/types.ts';
import { runTurn } from '../../drivers/run.ts';
import { route } from '../../engine/route.ts';
import { gitSnapshot } from '../../handoff/git.ts';
import { handoffNote } from '../../handoff/note.ts';
import { createSession, type SessionEvent, type SessionResult } from '../../session/run.ts';
import type { Context } from '../context.ts';
import { COMMAND_USAGE } from '../usage.ts';
import { clip, duration, fixed } from '../ui.ts';
import { renderDecision } from './route-impl.ts';

const USAGE = COMMAND_USAGE.run ?? '';

const newId = (): string => `${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`;

const laneLabel = (context: Context, id: string): string =>
  context.catalog.lanes.lanes.find((lane) => lane.id === id)?.label ?? id;

const renderDriver = (context: Context, event: DriverEvent): void => {
  const { ui } = context;
  switch (event.kind) {
    case 'text':
      ui.line(event.text.trimEnd());
      return;
    case 'tool':
      if (event.status === 'completed' || event.status === 'failed') {
        const mark = event.status === 'completed' ? ui.paint('dim', '·') : ui.paint('red', '✗');
        ui.line(
          `  ${mark} ${ui.paint('dim', clip(`${event.name} ${event.detail}`.replaceAll('\n', ' '), ui.width - 6))}`,
        );
      }
      return;
    case 'failure':
    case 'step':
    case 'session':
    case 'thought':
      return;
  }
};

const renderEvent = (context: Context, event: SessionEvent): void => {
  const { ui } = context;
  switch (event.kind) {
    case 'route': {
      const chosen = event.decision.chosen;
      const text =
        chosen === null
          ? ui.paint('yellow', 'no lane')
          : `${ui.paint('bold', chosen.label)} ${ui.paint('dim', `V ${fixed(chosen.value)}`)}`;
      ui.line(`${ui.paint('cyan', '▸')} ${event.role} on ${text}`);
      return;
    }
    case 'driver':
      renderDriver(context, event.event);
      return;
    case 'failure':
      ui.line(
        `${ui.paint('yellow', '!')} ${laneLabel(context, event.lane)}: ${event.failure.shape}. ${ui.paint('dim', clip(event.failure.message, 120))}`,
      );
      ui.line(`  ${ui.paint('dim', event.action)}`);
      return;
    case 'handoff':
      ui.line(
        ui.paint(
          'dim',
          handoffNote(laneLabel(context, event.from), laneLabel(context, event.to), event.failure),
        ),
      );
      return;
    case 'turn': {
      const { turn } = event;
      const tokens = `${turn.usage.input + turn.usage.cached} in, ${turn.usage.output} out`;
      ui.line(
        `  ${ui.paint('dim', `${event.role} turn: ${turn.requests} requests, ${turn.tools} tools, ${tokens}, ${duration(turn.durationMs)}`)}`,
      );
      return;
    }
  }
};

const OUTCOME_PAINT = {
  done: 'green',
  stopped: 'yellow',
  exhausted: 'red',
  failed: 'red',
} as const;

const renderResult = (context: Context, result: SessionResult): void => {
  const { ui } = context;
  ui.line();
  if (result.review !== null) {
    ui.line(ui.paint('bold', 'review'));
    ui.line(result.review);
    ui.line();
  }
  const handoffs =
    result.handoffs === 0
      ? ''
      : ` after ${result.handoffs} handoff${result.handoffs === 1 ? '' : 's'}`;
  ui.line(
    `${ui.paint(OUTCOME_PAINT[result.outcome], result.outcome)}${handoffs}. ${result.message}`,
  );
};

const dryRun = (context: Context): number => {
  const now = context.now();
  const world = context.world(now);
  const roles = ['execute'] as const;
  for (const role of roles) {
    const decision = route(context.policy, world, {
      role,
      now,
      currentLane: null,
      midTask: false,
      avoidFamily: null,
    });
    context.ui.line();
    context.ui.line(`  ${context.ui.paint('dim', `${role}: dry run, no model call`)}`);
    renderDecision(context, decision, false);
  }
  context.ui.line();
  return 0;
};

const sleepUnless = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });
  });

const positiveNumber = (text: string): number | null => {
  const value = Number(text);
  return Number.isFinite(value) && value > 0 ? value : null;
};

export const runCommand = async (context: Context, args: readonly string[]): Promise<number> => {
  const { values, positionals } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: {
      review: { type: 'boolean', default: false },
      dry: { type: 'boolean', default: false },
      timeout: { type: 'string', default: '30' },
      handoffs: { type: 'string', default: '4' },
      cwd: { type: 'string', default: process.cwd() },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  const task = positionals.join(' ').trim();
  const timeout = positiveNumber(values.timeout);
  const handoffs = Number(values.handoffs);
  if (
    values.help ||
    task === '' ||
    timeout === null ||
    !Number.isInteger(handoffs) ||
    handoffs < 0
  ) {
    (values.help ? context.ui.write : context.ui.error)(USAGE);
    return values.help ? 0 : 2;
  }
  const { ui } = context;
  ui.line(
    `${ui.paint('bold', 'freecode')} ${ui.paint('dim', clip(task.replaceAll('\n', ' '), ui.width - 10))}`,
  );
  if (values.dry) return dryRun(context);
  const controller = new AbortController();
  const stop = (): void => {
    if (controller.signal.aborted) process.exit(130);
    ui.line(ui.paint('yellow', '\nstopping. Press Ctrl-C again to quit now.'));
    controller.abort();
  };
  process.on('SIGINT', stop);
  const session = createSession(
    {
      store: context.store,
      catalog: context.catalog,
      policy: context.policy,
      readiness: (laneId) => context.readiness()[laneId] ?? { ready: false, why: 'unknown lane' },
      clock: context.now,
      sleep: (ms) => sleepUnless(ms, controller.signal),
      runTurn,
      git: gitSnapshot,
      newId,
    },
    {
      task,
      cwd: values.cwd,
      plan: false,
      review: values.review,
      maxHandoffs: handoffs,
      timeoutMs: timeout * 60_000,
      signal: controller.signal,
      onEvent: (event) => renderEvent(context, event),
    },
  );
  const result = await session.run();
  process.off('SIGINT', stop);
  renderResult(context, result);
  return result.outcome === 'done' ? 0 : result.outcome === 'stopped' ? 130 : 1;
};
