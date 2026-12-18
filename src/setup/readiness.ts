import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Lane } from '../catalog/lanes.ts';

export type LaneReadiness = { readonly ready: boolean; readonly why: string };

export type Credentials = { readonly checkedAt: number; readonly lines: readonly string[] };

const CREDENTIALS_TTL_MS = 60 * 60 * 1000;
const REFRESH_LOCK_MS = 60 * 1000;

const PROVIDER_CREDENTIALS: Readonly<Record<string, RegExp>> = {
  nvidia: /nvidia/iu,
  openrouter: /openrouter/iu,
  google: /google|gemini/iu,
  groq: /groq/iu,
  zai: /zai|z\.ai/iu,
};

const PROVIDER_SETUP: Readonly<Record<string, string>> = {
  nvidia: 'freecode setup nim',
  openrouter: 'freecode setup openrouter',
  google: 'freecode setup gemini',
  groq: 'freecode setup groq',
  zai: 'freecode setup zai',
};

const homeDirectory = (
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform,
): string => {
  if (platform === 'win32') return env.USERPROFILE ?? env.HOME ?? homedir();
  return env.HOME ?? homedir();
};

const pathValue = (
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform,
): string => {
  if (platform !== 'win32') return env.PATH ?? '';
  const entry = Object.entries(env).find(([key]) => key.toLowerCase() === 'path');
  return entry?.[1] ?? '';
};

const commandDirs = (
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform,
): string[] => {
  const home = homeDirectory(env, platform);
  const separator = platform === 'win32' ? ';' : ':';
  return [
    ...pathValue(env, platform)
      .split(separator)
      .filter((directory) => directory !== ''),
    join(home, '.opencode', 'bin'),
    join(home, '.local', 'bin'),
  ];
};

export const resolveCommand = (
  command: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
  platform: NodeJS.Platform = process.platform,
): string | null => {
  const suffixes = platform === 'win32' ? ['', '.exe', '.cmd', '.bat'] : [''];
  for (const directory of commandDirs(env, platform)) {
    for (const suffix of suffixes) {
      const candidate = join(directory, `${command}${suffix}`);
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
};

export const onPath = (
  command: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
  platform: NodeJS.Platform = process.platform,
): boolean => resolveCommand(command, env, platform) !== null;

export const credentialLines = (listing: string): readonly string[] =>
  listing
    .split('\n')
    .filter((line) => /\bstored\b/u.test(line))
    .map((line) => line.trim());

export const readCredentials = (path: string): Credentials | null =>
  existsSync(path)
    ? { checkedAt: statSync(path).mtimeMs, lines: credentialLines(readFileSync(path, 'utf8')) }
    : null;

export const refreshCredentials = (path: string): Credentials | null => {
  const command = resolveCommand('opencode', process.env) ?? 'opencode';
  const standalone = spawnSync(command, ['auth', 'list', '--standalone'], {
    encoding: 'utf8',
    timeout: 30_000,
  });
  const listed =
    standalone.status === 0
      ? standalone
      : spawnSync(command, ['auth', 'list'], { encoding: 'utf8', timeout: 30_000 });
  if (listed.status !== 0) return null;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, listed.stdout);
  return readCredentials(path);
};

const refreshLocked = (lock: string, now: number): boolean =>
  existsSync(lock) && now - statSync(lock).mtimeMs < REFRESH_LOCK_MS;

export type RefreshOptions = {
  readonly detached: true;
  readonly stdio: 'ignore';
  readonly windowsHide?: true;
};

export type RefreshLaunch = {
  readonly command: string;
  readonly args: readonly string[];
  readonly options: RefreshOptions;
};

export type RefreshSpawn = (
  command: string,
  args: readonly string[],
  options: RefreshOptions,
) => {
  readonly on: (event: 'error', listener: () => void) => unknown;
  readonly unref: () => void;
};

export type RefreshDeps = {
  readonly platform?: NodeJS.Platform;
  readonly spawn?: RefreshSpawn;
};

const powershellQuote = (value: string): string => `'${value.replaceAll("'", "''")}'`;

const windowsRefreshScript = (path: string, command: string): string =>
  [
    "$ErrorActionPreference = 'SilentlyContinue'",
    `$output = & ${powershellQuote(command)} auth list 2>$null`,
    '$encoding = New-Object System.Text.UTF8Encoding($false)',
    `[System.IO.File]::WriteAllLines(${powershellQuote(`${path}.tmp`)}, [string[]]@($output), $encoding)`,
    `Move-Item -Force -LiteralPath ${powershellQuote(`${path}.tmp`)} -Destination ${powershellQuote(path)}`,
    `Remove-Item -Force -LiteralPath ${powershellQuote(`${path}.lock`)}`,
  ].join('; ');

export const refreshLaunch = (
  path: string,
  command: string,
  platform: NodeJS.Platform = process.platform,
): RefreshLaunch => {
  if (platform === 'win32') {
    return {
      command: 'powershell.exe',
      args: [
        '-NoProfile',
        '-NonInteractive',
        '-WindowStyle',
        'Hidden',
        '-Command',
        windowsRefreshScript(path, command),
      ],
      options: { detached: true, stdio: 'ignore', windowsHide: true },
    };
  }
  const script =
    '"$2" auth list > "$1.tmp" 2>/dev/null; mv "$1.tmp" "$1" 2>/dev/null; rm -f "$1.lock"';
  return {
    command: 'sh',
    args: ['-c', script, 'sh', path, command],
    options: { detached: true, stdio: 'ignore' },
  };
};

const spawnDetached: RefreshSpawn = (command, args, options) =>
  spawn(command, [...args], options);

export const refreshCredentialsLater = (
  path: string,
  now: number,
  deps: RefreshDeps = {},
): void => {
  const platform = deps.platform ?? process.platform;
  const lock = `${path}.lock`;
  if (refreshLocked(lock, now)) return;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(lock, '');
  const command = resolveCommand('opencode', process.env, platform) ?? 'opencode';
  const launch = refreshLaunch(path, command, platform);
  const run = deps.spawn ?? spawnDetached;
  const child = run(launch.command, launch.args, launch.options);
  child.on('error', () => undefined);
  child.unref();
};

export const laneReadiness = (
  lane: Lane,
  credentials: Credentials | null,
  has: (command: string) => boolean,
): LaneReadiness => {
  if (!lane.enabled) return { ready: false, why: 'lane is turned off' };
  const command =
    lane.driver.kind === 'opencode'
      ? 'opencode'
      : lane.driver.kind === 'agy'
        ? 'agy'
        : lane.driver.command;
  if (!has(command))
    return { ready: false, why: `${command} is not installed (run: freecode setup)` };
  const pattern = PROVIDER_CREDENTIALS[lane.provider];
  if (lane.driver.kind !== 'opencode' || pattern === undefined)
    return { ready: true, why: 'ready' };
  if (credentials === null)
    return { ready: false, why: 'provider keys are not checked yet (run: freecode doctor)' };
  if (credentials.lines.some((line) => pattern.test(line))) return { ready: true, why: 'ready' };
  const fix = PROVIDER_SETUP[lane.provider] ?? 'freecode setup';
  return { ready: false, why: `no ${lane.provider} key in OpenCode (run: ${fix})` };
};

export const readinessOf = (
  lanes: readonly Lane[],
  credentials: Credentials | null,
  has: (command: string) => boolean,
): Record<string, LaneReadiness> => {
  const known = new Map<string, boolean>();
  const cachedHas = (command: string): boolean => {
    const hit = known.get(command) ?? has(command);
    known.set(command, hit);
    return hit;
  };
  return Object.fromEntries(
    lanes.map((lane) => [lane.id, laneReadiness(lane, credentials, cachedHas)]),
  );
};

const hasCommand = (command: string): boolean => onPath(command);

export const currentReadiness = (
  path: string,
  lanes: readonly Lane[],
  now: number,
): Record<string, LaneReadiness> => {
  const credentials = readCredentials(path);
  const stale = credentials === null || now - credentials.checkedAt > CREDENTIALS_TTL_MS;
  if (stale && hasCommand('opencode')) refreshCredentialsLater(path, now);
  return readinessOf(lanes, credentials, hasCommand);
};

export const checkedReadiness = (
  path: string,
  lanes: readonly Lane[],
): Record<string, LaneReadiness> => {
  return readinessOf(lanes, hasCommand('opencode') ? refreshCredentials(path) : null, hasCommand);
};
