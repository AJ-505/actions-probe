import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { ok, type Result } from '../core/result.ts';

export const SHELL_BEGIN = '# >>> freecode >>>';
export const SHELL_END = '# <<< freecode <<<';

export const SHELL_BLOCK = [
  SHELL_BEGIN,
  'export PATH="$HOME/.local/bin:$HOME/.opencode/bin:$PATH"',
  "alias fcode='freecode'",
  SHELL_END,
].join('\n');

export const POWERSHELL_BLOCK = [
  SHELL_BEGIN,
  '$env:Path = "$HOME/.local/bin;$HOME/.opencode/bin;$env:Path"',
  'Set-Alias fcode freecode',
  SHELL_END,
].join('\n');

const homeDirectory = (
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform,
): string => {
  if (platform === 'win32') return env.USERPROFILE ?? env.HOME ?? homedir();
  return env.HOME ?? homedir();
};

const shellBlock = (platform: NodeJS.Platform): string =>
  platform === 'win32' ? POWERSHELL_BLOCK : SHELL_BLOCK;

export const shellRcPaths = (
  env: Readonly<Record<string, string | undefined>> = process.env,
  platform: NodeJS.Platform = process.platform,
): readonly string[] => {
  const home = homeDirectory(env, platform);
  if (platform === 'win32') {
    return [
      join(home, 'Documents', 'PowerShell', 'Microsoft.PowerShell_profile.ps1'),
      join(home, 'Documents', 'WindowsPowerShell', 'Microsoft.PowerShell_profile.ps1'),
    ];
  }
  return [join(home, '.bashrc'), join(home, '.zshrc')];
};

export const applyShellBlock = (
  text: string,
  platform: NodeJS.Platform = process.platform,
): { readonly text: string; readonly changed: boolean } => {
  const block = shellBlock(platform);
  const start = text.indexOf(SHELL_BEGIN);
  const end = text.indexOf(SHELL_END);
  if (start >= 0 && end > start) {
    const next = `${text.slice(0, start)}${block}${text.slice(end + SHELL_END.length)}`;
    return { text: next, changed: next !== text };
  }
  const prefix = text === '' || text.endsWith('\n') ? text : `${text}\n`;
  return { text: `${prefix}${block}\n`, changed: true };
};

export type ShellBlockResult = {
  readonly path: string;
  readonly changed: boolean;
  readonly backup: string | null;
};

export const ensureShellAliases = (
  env: Readonly<Record<string, string | undefined>> = process.env,
  platform: NodeJS.Platform = process.platform,
): Result<readonly ShellBlockResult[], string> => {
  const results: ShellBlockResult[] = [];
  for (const path of shellRcPaths(env, platform)) {
    const exists = existsSync(path);
    const current = exists ? readFileSync(path, 'utf8') : '';
    const applied = applyShellBlock(current, platform);
    if (!applied.changed) {
      results.push({ path, changed: false, backup: null });
      continue;
    }
    mkdirSync(dirname(path), { recursive: true });
    let backup: string | null = null;
    if (exists) {
      const candidate = `${path}.bak-freecode`;
      if (!existsSync(candidate)) {
        copyFileSync(path, candidate);
        backup = candidate;
      }
    }
    writeFileSync(path, applied.text);
    results.push({ path, changed: true, backup });
  }
  return ok(results);
};
