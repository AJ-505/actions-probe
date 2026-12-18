import { parseArgs } from 'node:util';
import { err, ok, type Result } from '../../core/result.ts';
import { PROVIDERS, checkKey, providerById, type Provider } from '../../setup/providers.ts';
import {
  opencodeConfigPath,
  ensureGroqProvider,
  ensureKiloProvider,
  ensureNimProvider,
  ensureZaiProvider,
} from '../../setup/opencode-config.ts';
import {
  UNIX_INSTALL_COMMAND,
  installOpenCode,
  installPlan,
  openCodePath,
  openCodeVersion,
} from '../../setup/install.ts';
import { storeKey } from '../../setup/opencode-auth.ts';
import {
  AGENT_TOOLS,
  agentById,
  agentInstallPlan,
  installAgent,
  type AgentTool,
} from '../../setup/agents.ts';
import { onPath, resolveCommand } from '../../setup/readiness.ts';
import { ensureShellAliases } from '../../setup/shell.ts';
import {
  confirmChoice,
  interactive,
  openInBrowser,
  readClipboard,
  readStdin,
  askSecret,
} from '../prompt.ts';
import { table } from '../ui.ts';
import type { Context } from '../context.ts';
import { COMMAND_USAGE } from '../usage.ts';

const USAGE = COMMAND_USAGE.setup ?? '';

type SetupFlags = {
  readonly yes: boolean;
  readonly 'no-open': boolean;
  readonly 'from-clipboard': boolean;
  readonly 'key-stdin': boolean;
  readonly help: boolean;
};

const paint = (
  context: Context,
  style: 'bold' | 'dim' | 'green' | 'yellow' | 'red' | 'cyan',
  text: string,
): string => context.ui.paint(style, text);

const heading = (context: Context, title: string): void => {
  context.ui.line();
  context.ui.line(`  ${paint(context, 'bold', title)}`);
  context.ui.line();
};

const opencodeStep = async (context: Context, flags: SetupFlags): Promise<boolean> => {
  const { ui } = context;
  const found = openCodePath(context.env);
  if (found !== null) {
    const version = openCodeVersion(context.env) ?? 'version unknown';
    ui.line(
      `  ${paint(context, 'green', '✓')} OpenCode  ${version}  ${paint(context, 'dim', found)}`,
    );
    return true;
  }
  const plan = installPlan();
  ui.line(`  ${paint(context, 'yellow', '○')} OpenCode is not installed.`);
  ui.line(
    `  ${paint(context, 'dim', 'freecode drives OpenCode for the free Zen models and API providers.')}`,
  );
  ui.line(`  ${paint(context, 'dim', `Install command: ${plan.display}`)}`);
  const go = flags.yes || (await confirmChoice('Install OpenCode now?', true));
  if (!go) {
    ui.line(`  ${paint(context, 'dim', `Install it later with: ${plan.display}`)}`);
    ui.line(`  ${paint(context, 'dim', 'Or run: npm install -g @opencode/cli')}`);
    return false;
  }
  ui.line(`  ${paint(context, 'dim', 'Installing OpenCode. This can take a minute.')}`);
  const installed = installOpenCode(context.env);
  if (!installed.ok) {
    ui.error(`  freecode setup: ${installed.why}`);
    return false;
  }
  const version = openCodeVersion(context.env) ?? 'version unknown';
  ui.line(
    `  ${paint(context, 'green', '✓')} OpenCode installed  ${version}  ${paint(context, 'dim', installed.path)}`,
  );
  if (!onPath('opencode', context.env)) {
    ui.line(
      `  ${paint(context, 'yellow', '!')} Open a new terminal before running OpenCode commands directly.`,
    );
  }
  return true;
};

const readKey = async (provider: Provider, flags: SetupFlags): Promise<Result<string, string>> => {
  let key = '';
  if (flags['key-stdin']) {
    key = (await readStdin()).trim();
    if (key === '') return err('stdin had no key');
    return ok(key);
  }
  if (flags['from-clipboard']) {
    key = (readClipboard() ?? '').trim();
    if (key === '') return err('the clipboard is empty or unavailable');
    return ok(key);
  }
  if (!interactive()) {
    return err('no key given. Use --key-stdin or --from-clipboard, or run this in a terminal');
  }
  if (!flags['no-open']) openInBrowser(provider.keyPage);
  return askSecret('  Paste the key (hidden). Leave it empty to use the clipboard: ').then(
    (typed) => {
      const value = (typed === '' ? (readClipboard() ?? '') : typed).trim();
      return value === '' ? err('no key entered') : ok(value);
    },
  );
};

const connectProvider = async (
  context: Context,
  provider: Provider,
  flags: SetupFlags,
): Promise<number> => {
  const { ui } = context;
  heading(context, `${provider.label} setup`);
  if (openCodePath(context.env) === null) {
    ui.error(`  freecode setup: OpenCode is not installed. Run: freecode setup opencode`);
    return 1;
  }
  ui.line(`  ${paint(context, 'bold', '1. Open the key page')}`);
  ui.line(`     ${provider.keyPage}`);
  ui.line(`  ${paint(context, 'bold', '2. Make a free key')}`);
  for (const step of provider.steps) ui.line(`     ${paint(context, 'dim', `· ${step}`)}`);
  ui.line(`  ${paint(context, 'bold', '3. Paste it here')}`);
  ui.line(
    `     ${paint(context, 'dim', 'The key goes only to OpenCode. freecode does not store it in its own files.')}`,
  );
  ui.line();
  const typed = await readKey(provider, flags);
  if (!typed.ok) {
    ui.error(`  freecode setup: ${typed.error}`);
    return 2;
  }
  ui.line(
    `  ${paint(context, 'dim', `Checking the key with ${provider.label}. This can take a few seconds.`)}`,
  );
  const checked = await checkKey(provider, typed.value);
  if (!checked.ok) {
    ui.error(`  freecode setup: ${checked.why}`);
    return 1;
  }
  ui.line(`  ${paint(context, 'green', '✓')} Key accepted: ${checked.note}.`);
  const ensureConfig =
    provider.id === 'nim'
      ? ensureNimProvider
      : provider.id === 'groq'
        ? ensureGroqProvider
        : provider.id === 'zai'
          ? ensureZaiProvider
          : null;
  if (ensureConfig !== null) {
    const config = ensureConfig(context.env);
    if (!config.ok) {
      ui.error(`  freecode setup: could not update the OpenCode config: ${config.error}`);
      return 1;
    }
    if (config.value.changed) {
      ui.line(
        `  ${paint(context, 'green', '✓')} Added the ${provider.label} models to ${config.value.path}`,
      );
      if (config.value.backup !== null) {
        ui.line(`  ${paint(context, 'dim', `Backup of the old config: ${config.value.backup}`)}`);
      }
    } else {
      ui.line(
        `  ${paint(context, 'green', '✓')} ${provider.label} models are already in ${config.value.path}`,
      );
    }
  }
  const stored = storeKey(provider.integration, provider.label, typed.value);
  if (!stored.ok) {
    ui.error(`  freecode setup: ${stored.error}`);
    return 1;
  }
  ui.line(`  ${paint(context, 'green', '✓')} Key stored in OpenCode.`);
  const readiness = context.readiness(true);
  const lanes = context.catalog.lanes.lanes.filter(
    (lane) => lane.provider === provider.integration,
  );
  for (const lane of lanes) {
    const state = readiness[lane.id] ?? { ready: false, why: 'unknown' };
    const mark = state.ready ? paint(context, 'green', '✓') : paint(context, 'yellow', '○');
    ui.line(`  ${mark} ${lane.label}  ${paint(context, 'dim', state.why)}`);
  }
  ui.line();
  ui.line(
    `  ${paint(context, 'green', 'ready')} Start coding with: freecode run "fix the failing test"`,
  );
  ui.line();
  return 0;
};

const installAgents = async (
  context: Context,
  flags: SetupFlags,
  tools: readonly AgentTool[],
): Promise<{ readonly failures: number; readonly installed: number }> => {
  const { ui } = context;
  let failures = 0;
  let installedCount = 0;
  for (const tool of tools) {
    const found = resolveCommand(tool.command, context.env);
    if (found !== null) {
      ui.line(`  ${paint(context, 'green', '✓')} ${tool.label}  ${paint(context, 'dim', found)}`);
      ui.line(`    ${paint(context, 'dim', tool.note)}`);
      continue;
    }
    const plan = agentInstallPlan(tool);
    ui.line(`  ${paint(context, 'yellow', '○')} ${tool.label} is not installed.`);
    ui.line(`  ${paint(context, 'dim', `Install command: ${plan.display}`)}`);
    const go = flags.yes || (await confirmChoice(`Install ${tool.label} now?`, true));
    if (!go) {
      ui.line(`  ${paint(context, 'dim', `Install it later with: freecode setup ${tool.id}`)}`);
      continue;
    }
    ui.line(`  ${paint(context, 'dim', `Installing ${tool.label}. This can take a minute.`)}`);
    const result = installAgent(tool, context.env);
    if (!result.ok) {
      ui.error(`  freecode setup: ${result.why}`);
      failures += 1;
      continue;
    }
    installedCount += 1;
    ui.line(
      `  ${paint(context, 'green', '✓')} ${tool.label} installed  ${paint(context, 'dim', result.path)}`,
    );
    ui.line(`    ${paint(context, 'dim', tool.note)}`);
  }
  return { failures, installed: installedCount };
};

const shellStep = (context: Context): number => {
  const { ui } = context;
  const written = ensureShellAliases(context.env);
  if (!written.ok) {
    ui.error(`  freecode setup: ${written.error}`);
    return 1;
  }
  for (const file of written.value) {
    if (file.changed) {
      ui.line(
        `  ${paint(context, 'green', '✓')} Added the fcode alias and PATH block to ${file.path}`,
      );
      if (file.backup !== null) {
        ui.line(`  ${paint(context, 'dim', `Backup of the old file: ${file.backup}`)}`);
      }
    } else {
      ui.line(`  ${paint(context, 'green', '✓')} ${file.path} already has the freecode block`);
    }
  }
  ui.line(
    `  ${paint(context, 'dim', 'Open a new shell, or source the file, then use fcode to open freecode.')}`,
  );
  return 0;
};

const acpGuide = (context: Context): number => {
  const { ui } = context;
  heading(context, 'CLI agents');
  ui.line(
    `  ${paint(context, 'dim', 'Install the tool, sign in with its own CLI, and freecode will find it on PATH.')}`,
  );
  ui.line();
  const rows = [
    [
      'Antigravity CLI',
      'curl -fsSL https://antigravity.google/cli/install.sh | bash',
      'agy --print (headless)',
      'Free Gemini 4 Hydrogen week, 5-hour and weekly quota',
    ],
    [
      'Grok Build',
      'curl -fsSL https://x.ai/cli/unified/install.sh | bash',
      'grok agent stdio',
      'Free Grok 4.7, weak sentiment, supervised only',
    ],
    [
      'GitHub Copilot CLI',
      'curl -fsSL https://gh.io/copilot-install | bash',
      'copilot --acp --stdio',
      'Copilot Free 50 chats a month, auto model',
    ],
    [
      'Open Interpreter',
      'releases: github.com/openinterpreter/openinterpreter',
      'interpreter acp',
      'No free model; bring your own key or local model',
    ],
  ];
  table(
    ui,
    [
      { title: 'agent' },
      { title: 'install', max: 55 },
      { title: 'driver command', max: 24 },
      { title: 'free tier', max: 44 },
    ],
    rows,
  );
  ui.line();
  ui.line(`  ${paint(context, 'dim', 'After you sign in, run: freecode doctor')}`);
  ui.line();
  return 0;
};

const providerTable = (
  context: Context,
  current: Readonly<Record<string, { ready: boolean; why: string }>>,
): void => {
  const { ui } = context;
  table(
    ui,
    [{ title: '' }, { title: 'lane', max: 42 }, { title: 'provider', max: 16 }, { title: 'why' }],
    context.catalog.lanes.lanes.map((lane) => {
      const state = current[lane.id] ?? { ready: false, why: 'unknown' };
      const mark = state.ready ? paint(context, 'green', '●') : paint(context, 'red', '○');
      return [mark, lane.label, lane.provider, paint(context, 'dim', state.why)];
    }),
  );
};

const statusStep = (context: Context): number => {
  const { ui } = context;
  heading(context, 'freecode setup status');
  const path = openCodePath(context.env);
  if (path === null) {
    ui.line(
      `  ${paint(context, 'red', '○')} OpenCode is not installed (run: freecode setup opencode)`,
    );
  } else {
    ui.line(
      `  ${paint(context, 'green', '✓')} OpenCode  ${openCodeVersion(context.env) ?? 'version unknown'}  ${paint(context, 'dim', path)}`,
    );
  }
  ui.line(`  ${paint(context, 'dim', `OpenCode config: ${opencodeConfigPath(context.env)}`)}`);
  for (const tool of AGENT_TOOLS) {
    const found = resolveCommand(tool.command, context.env);
    if (found === null) {
      ui.line(
        `  ${paint(context, 'red', '○')} ${tool.label} is not installed (run: freecode setup ${tool.id})`,
      );
    } else {
      ui.line(`  ${paint(context, 'green', '✓')} ${tool.label}  ${paint(context, 'dim', found)}`);
    }
  }
  ui.line();
  const current = context.readiness(true);
  providerTable(context, current);
  ui.line();
  return 0;
};

const wizard = async (context: Context, flags: SetupFlags): Promise<number> => {
  const { ui } = context;
  heading(context, 'freecode setup');
  ui.line(
    `  ${paint(context, 'dim', 'This installs OpenCode and the free CLI agents, connects providers, and adds the shell alias. Keys stay in OpenCode, not in freecode.')}`,
  );
  ui.line();
  ui.line(`  ${paint(context, 'bold', 'Step 1 of 5 · OpenCode')}`);
  ui.line();
  const installed = await opencodeStep(context, flags);
  if (!installed) {
    ui.line();
    ui.line(
      `  ${paint(context, 'yellow', 'OpenCode is required for the free Zen models and the API lanes.')}`,
    );
    ui.line(`  ${paint(context, 'dim', `Install it with: ${UNIX_INSTALL_COMMAND}`)}`);
    ui.line();
    return 1;
  }
  const keyless = ensureKiloProvider(context.env);
  if (keyless.ok && keyless.value.changed) {
    ui.line(
      `  ${paint(context, 'green', '✓')} Added the keyless Kilo Gateway provider to ${keyless.value.path}`,
    );
  }
  ui.line();
  ui.line(`  ${paint(context, 'bold', 'Step 2 of 5 · Free providers')}`);
  ui.line();
  const initial = context.readiness(true);
  let changed = false;
  let failures = 0;
  for (const provider of PROVIDERS) {
    const lanes = context.catalog.lanes.lanes.filter(
      (lane) => lane.provider === provider.integration,
    );
    const ready = lanes.filter((lane) => (initial[lane.id]?.ready ?? false) === true);
    if (ready.length === lanes.length && lanes.length > 0) {
      ui.line(`  ${paint(context, 'green', '✓')} ${provider.label} is connected.`);
      const replace = await confirmChoice(`Replace the ${provider.label} key?`, false);
      if (!replace) continue;
    } else {
      ui.line(
        `  ${paint(context, 'yellow', '○')} ${provider.label}  ${paint(context, 'dim', lanes.map((lane) => lane.label).join(', '))}`,
      );
      const connect = await confirmChoice(`Connect ${provider.label} now?`, true);
      if (!connect) continue;
    }
    const code = await connectProvider(context, provider, flags);
    if (code === 0) changed = true;
    if (code !== 0) failures += 1;
  }
  if (!interactive()) {
    ui.line();
    ui.line(`  ${paint(context, 'dim', 'Non-interactive run: provider prompts were skipped.')}`);
    ui.line(
      `  ${paint(context, 'dim', 'Connect keys later with: freecode setup nim | openrouter | gemini | groq | zai')}`,
    );
  }
  ui.line();
  ui.line(`  ${paint(context, 'bold', 'Step 3 of 5 · CLI agents')}`);
  ui.line();
  const agents = await installAgents(context, flags, AGENT_TOOLS);
  failures += agents.failures;
  if (!interactive() && !flags.yes) {
    ui.line();
    ui.line(
      `  ${paint(context, 'dim', 'Non-interactive run: missing agents were skipped. Use --yes to install them.')}`,
    );
  }
  ui.line();
  ui.line(`  ${paint(context, 'bold', 'Step 4 of 5 · Shell alias')}`);
  ui.line();
  failures += shellStep(context);
  ui.line();
  ui.line(`  ${paint(context, 'bold', 'Step 5 of 5 · Check')}`);
  ui.line();
  const final = context.readiness(true);
  providerTable(context, final);
  ui.line();
  ui.line(`  ${paint(context, 'bold', 'Next')}`);
  ui.line(`    freecode status                 see every lane and the pick for each role`);
  ui.line(
    `    freecode run "fix the test"     start a task; freecode hands off when a free bucket runs out`,
  );
  ui.line(`    freecode                        open the interactive TUI`);
  ui.line(`    freecode setup acp              install notes for CLI agents`);
  ui.line();
  if (changed) {
    ui.line(`  ${paint(context, 'dim', 'Provider keys or tools changed in this run.')}`);
    ui.line();
  }
  return failures === 0 ? 0 : 1;
};

export const setupCommand = async (context: Context, args: readonly string[]): Promise<number> => {
  const { values, positionals } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: {
      yes: { type: 'boolean', short: 'y', default: false },
      'no-open': { type: 'boolean', default: false },
      'from-clipboard': { type: 'boolean', default: false },
      'key-stdin': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    context.ui.write(USAGE);
    return 0;
  }
  const flags: SetupFlags = values;
  const step = positionals[0] ?? 'all';
  if (step === 'all') return wizard(context, flags);
  if (step === 'status') return statusStep(context);
  if (step === 'acp') return acpGuide(context);
  if (step === 'shell') {
    heading(context, 'Shell alias');
    const code = shellStep(context);
    context.ui.line();
    return code;
  }
  if (step === 'agents' || agentById(step) !== null) {
    heading(context, step === 'agents' ? 'CLI agents' : 'CLI agent');
    const tools = step === 'agents' ? AGENT_TOOLS : [agentById(step)];
    const valid = tools.filter((tool): tool is AgentTool => tool !== null);
    const result = await installAgents(context, flags, valid);
    context.ui.line();
    context.ui.line(`  ${paint(context, 'dim', 'Run freecode setup status to check readiness.')}`);
    context.ui.line();
    return result.failures === 0 ? 0 : 1;
  }
  if (step === 'opencode') {
    heading(context, 'OpenCode setup');
    const installed = await opencodeStep(context, flags);
    if (!installed) return 1;
    context.ui.line();
    context.ui.line(`  ${paint(context, 'dim', 'Next: freecode setup nim')}`);
    context.ui.line();
    return 0;
  }
  if (step === 'kilo') {
    heading(context, 'Kilo Gateway setup');
    const result = ensureKiloProvider(context.env);
    if (!result.ok) {
      context.ui.error(`  freecode setup: could not update the OpenCode config: ${result.error}`);
      return 1;
    }
    context.ui.line(
      `  ${paint(context, 'green', '✓')} ${result.value.changed ? 'Added' : 'Kept'} the keyless Kilo Gateway provider in ${result.value.path}`,
    );
    context.ui.line(
      `  ${paint(context, 'dim', 'Kilo free models need no key but may log or train on prompts.')}`,
    );
    context.ui.line();
    return 0;
  }
  const provider = providerById(step);
  if (provider === null) {
    context.ui.error(`freecode setup: unknown step ${step}\n\n${USAGE}`);
    return 2;
  }
  return connectProvider(context, provider, flags);
};
