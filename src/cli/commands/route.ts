import { COMMAND_USAGE } from '../usage.ts';

const hasHelp = (args: readonly string[]): boolean =>
  args.includes('--help') || args.includes('-h');

export const routeEntry = async (args: readonly string[]): Promise<number> => {
  if (hasHelp(args)) {
    process.stdout.write(COMMAND_USAGE.route ?? '');
    return 0;
  }
  const [{ withContext }, impl] = await Promise.all([
    import('../context.ts'),
    import('./route-impl.ts'),
  ]);
  return withContext(impl.routeCommand)(args);
};
