import { VERSION } from './version.ts';

type Command = {
  readonly summary: string;
  readonly load: () => Promise<(args: readonly string[]) => Promise<number> | number>;
};

const COMMANDS: Readonly<Record<string, Command>> = {
  tui: {
    summary: 'interactive coding TUI (default when run with no task)',
    load: async () => (await import('./commands/tui.ts')).tuiCommand,
  },
  run: {
    summary: 'run a coding task on the best free lane, with handoff on failure',
    load: async () => (await import('./commands/run.ts')).runEntry,
  },
  status: {
    summary: 'show every lane, its bucket, its health, and the pick for each role',
    load: async () => (await import('./commands/status.ts')).statusEntry,
  },
  route: {
    summary: 'explain the routing decision for one role at one time',
    load: async () => (await import('./commands/route.ts')).routeEntry,
  },
  models: {
    summary: 'list, show, add, or remove scored models',
    load: async () => (await import('./commands/models.ts')).modelsEntry,
  },
  tiers: {
    summary: 'show the lane tier list and how speed changes selection',
    load: async () => (await import('./commands/tiers.ts')).tiersEntry,
  },
  sim: {
    summary: 'simulate a work day of routing',
    load: async () => (await import('./commands/sim.ts')).simEntry,
  },
  setup: {
    summary: 'install OpenCode and connect the free providers, step by step',
    load: async () => (await import('./commands/setup.ts')).setupCommand,
  },
  doctor: {
    summary: 'check the install, the keys, and the state database',
    load: async () => (await import('./commands/doctor.ts')).doctorEntry,
  },
  history: {
    summary: 'list past sessions, or show the journal of one',
    load: async () => (await import('./commands/history.ts')).historyEntry,
  },
};

const help = (): string =>
  [
    `freecode ${VERSION}`,
    'Code all day on free AI models. freecode picks the best free lane for each task and hands off when one runs out.',
    '',
    'Usage:',
    '  freecode                     open the interactive TUI',
    '  freecode --tty               open the TUI in compact TTY mode',
    '  freecode "<task>"            run one task (same as freecode run "<task>")',
    '  freecode <command> [flags]',
    '',
    'Commands:',
    ...Object.entries(COMMANDS).map(([name, command]) => `  ${name.padEnd(9)}${command.summary}`),
    '',
    'Run freecode <command> --help for the flags of one command.',
    '',
  ].join('\n');

const main = async (argv: readonly string[]): Promise<number> => {
  const [first, ...rest] = argv;
  if (first === undefined) {
    if (process.stdin.isTTY === true && process.stdout.isTTY === true) {
      const entry = await COMMANDS.tui?.load();
      return entry === undefined ? 2 : entry([]);
    }
    process.stdout.write(help());
    return 0;
  }
  if (first === '--help' || first === '-h' || first === 'help') {
    process.stdout.write(help());
    return 0;
  }
  if (first === '--tty') {
    const entry = await COMMANDS.tui?.load();
    return entry === undefined ? 2 : entry(argv);
  }
  if (first === '--version' || first === '-v' || first === 'version') {
    process.stdout.write(`${VERSION}\n`);
    return 0;
  }
  const command = COMMANDS[first];
  if (command === undefined && first.startsWith('-')) {
    process.stderr.write(`freecode: unknown flag ${first}\n\n${help()}`);
    return 2;
  }
  const entry = await (command ?? COMMANDS.run)?.load();
  return entry === undefined ? 2 : entry(command === undefined ? argv : rest);
};

const closeQuietly = (stream: NodeJS.WriteStream): void => {
  stream.on('error', (error: NodeJS.ErrnoException) => {
    process.exit(error.code === 'EPIPE' ? 0 : 1);
  });
};

closeQuietly(process.stdout);
closeQuietly(process.stderr);

void (async () => {
  process.exitCode = await main(process.argv.slice(2));
})();
