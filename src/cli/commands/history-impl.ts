import { parseArgs } from 'node:util';
import type { Context } from '../context.ts';
import { COMMAND_USAGE } from '../usage.ts';
import { clip, table } from '../ui.ts';
import { stamp } from './route-impl.ts';

const OUTCOME_STYLE: Readonly<Record<string, 'green' | 'yellow' | 'red' | 'dim'>> = {
  done: 'green',
  running: 'yellow',
  stopped: 'dim',
  exhausted: 'red',
  failed: 'red',
};

const listSessions = (context: Context, limit: number): number => {
  const { ui } = context;
  const sessions = context.store.sessions(limit);
  ui.line();
  if (sessions.length === 0) {
    ui.line(`  No sessions yet. Start one with: freecode "<task>"`);
    ui.line();
    return 0;
  }
  table(
    ui,
    [{ title: 'id' }, { title: 'started' }, { title: 'status' }, { title: 'task', max: 70 }],
    sessions.map((session) => [
      session.id,
      stamp(session.startedAt),
      ui.paint(OUTCOME_STYLE[session.status] ?? 'dim', session.status),
      session.task.replaceAll('\n', ' '),
    ]),
  );
  ui.line();
  ui.line(`  ${ui.paint('dim', 'Show one session: freecode history <id>')}`);
  ui.line();
  return 0;
};

const showSession = (context: Context, id: string, full: boolean): number => {
  const { ui } = context;
  const entries = context.store.journal(id);
  if (entries.length === 0) {
    ui.error(`freecode history: no session ${id}`);
    return 1;
  }
  ui.line();
  for (const entry of entries) {
    const time = new Date(entry.at).toISOString().slice(11, 19);
    const lane = entry.lane === null ? '' : ui.paint('cyan', ` ${entry.lane}`);
    const body = full
      ? entry.data
      : clip(entry.data.replaceAll('\n', ' ⏎ '), Math.max(20, ui.width - 40));
    ui.line(`  ${ui.paint('dim', time)} ${entry.kind.padEnd(8)}${lane}  ${body}`);
  }
  ui.line();
  return 0;
};

export const historyCommand = (context: Context, args: readonly string[]): number => {
  const { values, positionals } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: {
      limit: { type: 'string', default: '20' },
      full: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    context.ui.write(COMMAND_USAGE.history ?? '');
    return 0;
  }
  const id = positionals[0];
  if (id !== undefined) return showSession(context, id, values.full);
  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1) {
    context.ui.error('freecode history: --limit must be a whole number above 0');
    return 2;
  }
  return listSessions(context, limit);
};
