import { COMMAND_USAGE } from '../usage.ts';

const hasHelp = (args: readonly string[]): boolean =>
  args.includes('--help') || args.includes('-h');

export const tuiCommand = async (args: readonly string[]): Promise<number> => {
  if (hasHelp(args)) {
    process.stdout.write(COMMAND_USAGE.tui ?? '');
    return 0;
  }
  const unknown = args.find((arg) => arg !== '--tty');
  if (unknown !== undefined) {
    process.stderr.write(`freecode tui: unknown argument ${unknown}\n\n${COMMAND_USAGE.tui ?? ''}`);
    return 2;
  }
  if (process.stdin.isTTY !== true || process.stdout.isTTY !== true) {
    process.stderr.write('freecode tui: needs an interactive terminal\n');
    return 2;
  }
  const [{ createUi }, { openContext }, { runTui }] = await Promise.all([
    import('../ui.ts'),
    import('../context.ts'),
    import('./tui-impl.ts'),
  ]);
  const ui = createUi(process.stdout, process.stderr, process.env);
  const context = openContext(ui, process.env);
  if (!context.ok) {
    ui.error(`freecode: ${context.error}`);
    return 1;
  }
  const code = await runTui(context.value, { mode: args.includes('--tty') ? 'tty' : 'fullscreen' });
  context.value.store.close();
  return code;
};
