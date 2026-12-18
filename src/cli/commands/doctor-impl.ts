import { openCodePath, openCodeVersion } from '../../setup/install.ts';
import type { Context } from '../context.ts';
import { COMMAND_USAGE } from '../usage.ts';
import { VERSION } from '../version.ts';

type Check = { readonly ok: boolean; readonly label: string; readonly detail: string };

const USAGE = COMMAND_USAGE.doctor ?? '';

const opencodeCheck = (context: Context): Check => {
  const path = openCodePath(context.env);
  const version = openCodeVersion(context.env);
  return path === null || version === null
    ? { ok: false, label: 'OpenCode', detail: 'not installed. Run: freecode setup' }
    : { ok: true, label: 'OpenCode', detail: `${version} · ${path}` };
};

export const doctorCommand = (context: Context, args: readonly string[]): number => {
  const { ui } = context;
  if (args.includes('--help') || args.includes('-h')) {
    ui.write(USAGE);
    return 0;
  }
  ui.line();
  ui.line(`  ${ui.paint('bold', 'freecode doctor')}  ${VERSION}`);
  ui.line();
  ui.line(
    `  ${ui.paint('dim', 'Asking OpenCode for its version and keys. This can take 10 seconds.')}`,
  );
  ui.line();
  const readiness = context.readiness(true);
  const lanes = context.catalog.lanes.lanes;
  const checks: Check[] = [
    opencodeCheck(context),
    {
      ok: true,
      label: 'catalog',
      detail: `${context.catalog.models.models.length} models (${context.catalog.userIds.length} yours), ${lanes.length} lanes`,
    },
    {
      ok: true,
      label: 'state',
      detail: `${context.paths.database} (${context.store.sessions(1_000_000).length} sessions)`,
    },
    ...lanes.map((lane) => {
      const state = readiness[lane.id] ?? { ready: false, why: 'unknown' };
      return { ok: state.ready, label: lane.label, detail: state.why };
    }),
  ];
  for (const check of checks) {
    const mark = check.ok ? ui.paint('green', '✓') : ui.paint('red', '✗');
    ui.line(`  ${mark} ${check.label.padEnd(38)} ${ui.paint('dim', check.detail)}`);
  }
  const ready = lanes.filter((lane) => readiness[lane.id]?.ready === true).length;
  ui.line();
  ui.line(
    `  ${ready} of ${lanes.length} lanes are ready.${ready === lanes.length ? '' : ' Run freecode setup to connect more.'}`,
  );
  ui.line();
  return checks[0]?.ok === true && ready > 0 ? 0 : 1;
};
