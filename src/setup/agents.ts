import { spawnSync } from 'node:child_process';
import type { InstallPlan } from './install.ts';
import { resolveCommand } from './readiness.ts';

export type AgentId = 'antigravity' | 'grok' | 'copilot';

export type AgentTool = {
  readonly id: AgentId;
  readonly label: string;
  readonly command: string;
  readonly unixCommand: string;
  readonly windowsPlan: InstallPlan;
  readonly login: string;
  readonly note: string;
};

const windowsPowerShell = (url: string, display: string): InstallPlan => ({
  display,
  command: 'powershell',
  args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `irm ${url} | iex`],
});

export const AGENT_TOOLS: readonly AgentTool[] = [
  {
    id: 'antigravity',
    label: 'Antigravity CLI',
    command: 'agy',
    unixCommand: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
    windowsPlan: windowsPowerShell(
      'https://antigravity.google/cli/install.ps1',
      'irm https://antigravity.google/cli/install.ps1 | iex',
    ),
    login: 'agy',
    note: 'Gemini 4 Hydrogen weekly free lane. Run agy once to sign in.',
  },
  {
    id: 'grok',
    label: 'Grok Build',
    command: 'grok',
    unixCommand: 'curl -fsSL https://x.ai/cli/unified/install.sh | bash',
    windowsPlan: windowsPowerShell(
      'https://x.ai/cli/unified/install.ps1',
      'irm https://x.ai/cli/unified/install.ps1 | iex',
    ),
    login: 'grok',
    note: 'Grok 4.7 A-tier lane. Run grok once to sign in.',
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot CLI',
    command: 'copilot',
    unixCommand: 'curl -fsSL https://gh.io/copilot-install | bash',
    windowsPlan: {
      display: 'winget install -e --id GitHub.Copilot',
      command: 'winget',
      args: [
        'install',
        '-e',
        '--id',
        'GitHub.Copilot',
        '--accept-source-agreements',
        '--accept-package-agreements',
      ],
    },
    login: 'copilot',
    note: 'Copilot Free review lane. Run copilot once to sign in.',
  },
];

export const agentById = (id: string): AgentTool | null =>
  AGENT_TOOLS.find((tool) => tool.id === id) ?? null;

export const agentInstallPlan = (
  tool: AgentTool,
  platform: NodeJS.Platform = process.platform,
): InstallPlan => {
  if (platform === 'win32') return tool.windowsPlan;
  return {
    display: tool.unixCommand,
    command: 'bash',
    args: ['-c', tool.unixCommand],
  };
};

export type AgentInstallResult =
  | { readonly ok: true; readonly path: string; readonly note: string }
  | { readonly ok: false; readonly why: string };

export const installAgent = (
  tool: AgentTool,
  env: Readonly<Record<string, string | undefined>> = process.env,
): AgentInstallResult => {
  const existing = resolveCommand(tool.command, env);
  if (existing !== null) return { ok: true, path: existing, note: 'already installed' };
  const plan = agentInstallPlan(tool);
  const ran = spawnSync(plan.command, [...plan.args], {
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 300_000,
  });
  const installed = resolveCommand(tool.command, env);
  if (ran.error !== undefined) {
    return { ok: false, why: `could not run the installer: ${ran.error.message}` };
  }
  if (installed === null) {
    const tail = (ran.stderr ?? '').trim().split('\n').slice(-2).join(' ');
    const detail = tail === '' ? '' : ` (${tail.slice(0, 160)})`;
    return {
      ok: false,
      why: `installer exited with code ${ran.status ?? 'unknown'}${detail}. Install manually with: ${plan.display}`,
    };
  }
  return { ok: true, path: installed, note: 'installed' };
};
