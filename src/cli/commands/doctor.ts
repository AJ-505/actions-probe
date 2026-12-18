import { COMMAND_USAGE } from '../usage.ts';

const hasHelp = (args: readonly string[]): boolean =>
  args.includes('--help') || args.includes('-h');

export const doctorEntry = async (args: readonly string[]): Promise<number> => {
  if (hasHelp(args)) {
    process.stdout.write(COMMAND_USAGE.doctor ?? '');
    return 0;
  }
  const [{ withContext }, impl] = await Promise.all([
    import('../context.ts'),
    import('./doctor-impl.ts'),
  ]);
  return withContext(impl.doctorCommand)(args);
};
