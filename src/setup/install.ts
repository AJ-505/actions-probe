import { spawnSync } from 'node:child_process';
import { onPath, resolveCommand } from './readiness.ts';

export const UNIX_INSTALL_COMMAND = 'curl -fsSL https://opencode.ai/v2/install | bash';
export const NPM_INSTALL_COMMAND = 'npm install -g @opencode/cli';

export type InstallPlan = {
  readonly display: string;
  readonly command: string;
  readonly args: readonly string[];
};

export const opencodeDownloadUrl = (platform: NodeJS.Platform, arch: string): string => {
  if (platform === 'darwin') {
    return arch === 'arm64'
      ? 'https://opencode.ai/update/api/latest/cli/opencode/opencode-darwin-arm64.zip'
      : 'https://opencode.ai/update/api/latest/cli/opencode/opencode-darwin-x64.zip';
  }
  if (platform === 'win32') {
    return arch === 'arm64'
      ? 'https://opencode.ai/update/api/latest/cli/opencode/opencode-windows-arm64.zip'
      : 'https://opencode.ai/update/api/latest/cli/opencode/opencode-windows-x64.zip';
  }
  if (platform === 'linux') {
    return arch === 'arm64'
      ? 'https://opencode.ai/update/api/latest/cli/opencode/opencode-linux-arm64.tar.gz'
      : 'https://opencode.ai/update/api/latest/cli/opencode/opencode-linux-x64.tar.gz';
  }
  return '';
};

const windowsScript = (arch: string): string => {
  const url = opencodeDownloadUrl('win32', arch);
  return [
    "$dir = Join-Path $env:USERPROFILE '.opencode\\bin'",
    'New-Item -ItemType Directory -Force -Path $dir | Out-Null',
    "$zip = Join-Path $env:TEMP 'opencode-freecode.zip'",
    `Invoke-WebRequest -Uri '${url}' -OutFile $zip`,
    'Expand-Archive -LiteralPath $zip -DestinationPath $dir -Force',
    'Remove-Item $zip -Force',
    "$userPath = [Environment]::GetEnvironmentVariable('Path','User')",
    'if ($userPath -notlike "*$dir*") { [Environment]::SetEnvironmentVariable("Path", ($userPath.TrimEnd(";") + ";" + $dir), "User") }',
  ].join('; ');
};

export const installPlan = (
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): InstallPlan => {
  if (platform === 'win32') {
    const script = windowsScript(arch);
    return {
      display: 'download the OpenCode Windows binary and add it to your user PATH',
      command: 'powershell',
      args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
    };
  }
  return {
    display: UNIX_INSTALL_COMMAND,
    command: 'bash',
    args: ['-c', UNIX_INSTALL_COMMAND],
  };
};

export type InstallResult =
  | { readonly ok: true; readonly path: string; readonly note: string }
  | { readonly ok: false; readonly why: string };

export const openCodePath = (
  env: Readonly<Record<string, string | undefined>> = process.env,
): string | null => resolveCommand('opencode', env);

export const installOpenCode = (
  env: Readonly<Record<string, string | undefined>> = process.env,
): InstallResult => {
  const already = openCodePath(env);
  if (already !== null) return { ok: true, path: already, note: 'already installed' };
  const plan = installPlan();
  const ran = spawnSync(plan.command, [...plan.args], {
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 300_000,
  });
  const installed = openCodePath(env);
  if (ran.error !== undefined)
    return { ok: false, why: `could not run the installer: ${ran.error.message}` };
  if (installed === null) {
    return {
      ok: false,
      why: `the installer exited with code ${ran.status ?? 'unknown'}. Install manually with: ${plan.display}`,
    };
  }
  return { ok: true, path: installed, note: 'installed' };
};

export const openCodeVersion = (
  env: Readonly<Record<string, string | undefined>> = process.env,
): string | null => {
  const command = openCodePath(env);
  if (command === null) return null;
  const ran = spawnSync(command, ['--version'], {
    encoding: 'utf8',
    timeout: 15_000,
    env: { ...process.env, ...env },
  });
  if (ran.status !== 0) return null;
  return ran.stdout.trim().split('\n')[0] ?? '';
};

export const opencodeInstalled = (
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean => onPath('opencode', env);
