import { COMMAND_USAGE } from '../usage.ts';

const hasHelp = (args: readonly string[]): boolean =>
  args.includes('--help') || args.includes('-h');

export const modelsEntry = async (args: readonly string[]): Promise<number> => {
  if (hasHelp(args)) {
    process.stdout.write(COMMAND_USAGE.models ?? '');
    return 0;
  }
  const [{ withContext }, impl] = await Promise.all([
    import('../context.ts'),
    import('./models-impl.ts'),
  ]);
  return withContext(impl.modelsCommand)(args);
};
