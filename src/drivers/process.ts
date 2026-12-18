import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { createInterface } from 'node:readline';

export type ProcessSpec = {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd: string;
  readonly env?: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly signal: AbortSignal;
  readonly onLine: (line: string) => void;
  readonly onStart?: (child: ChildProcess) => void;
};

export type ProcessEnd = {
  readonly code: number | null;
  readonly spawnError: string | null;
  readonly timedOut: boolean;
  readonly aborted: boolean;
  readonly stderrTail: string;
};

export type ProcessOptions = {
  readonly platform?: NodeJS.Platform;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly home?: string;
  readonly spawnProcess?: typeof spawn;
  readonly spawnSyncProcess?: typeof spawnSync;
};

const STDERR_TAIL = 4000;
const GRACE_MS = 500;

const isWindows = (platform: NodeJS.Platform): boolean => platform === 'win32';

const pathEntry = (
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform,
): string => {
  if (!isWindows(platform)) return env.PATH ?? '';
  const key = Object.keys(env).find((name) => name.toUpperCase() === 'PATH');
  return key === undefined ? '' : (env[key] ?? '');
};

const agentPath = (
  env: Readonly<Record<string, string | undefined>>,
  home: string,
  platform: NodeJS.Platform,
): string => {
  const extra = [join(home, '.opencode', 'bin'), join(home, '.local', 'bin')].filter((directory) =>
    existsSync(directory),
  );
  const separator = isWindows(platform) ? ';' : delimiter;
  return [pathEntry(env, platform), ...extra]
    .filter((directory) => directory !== '')
    .join(separator);
};

export const buildEnv = (
  base: Readonly<Record<string, string | undefined>>,
  pathValue: string,
  overrides: Readonly<Record<string, string>> | undefined,
  platform: NodeJS.Platform = process.platform,
): Record<string, string | undefined> => {
  const windows = isWindows(platform);
  let pathKey = 'PATH';
  if (windows) {
    pathKey = Object.keys(base).find((key) => key.toUpperCase() === 'PATH') ?? 'Path';
  }
  const env: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(base)) {
    if (key === pathKey || (windows && key.toUpperCase() === 'PATH')) continue;
    env[key] = value;
  }
  env[pathKey] = pathValue;
  if (overrides !== undefined) {
    for (const [key, value] of Object.entries(overrides)) {
      if (windows && key.toUpperCase() === 'PATH') {
        env[pathKey] = value;
      } else {
        env[key] = value;
      }
    }
  }
  return env;
};

export const killTree = (
  child: Pick<ChildProcess, 'pid' | 'exitCode' | 'kill'>,
  signal: NodeJS.Signals,
  platform: NodeJS.Platform = process.platform,
  runSync: typeof spawnSync = spawnSync,
): void => {
  if (child.pid === undefined || child.exitCode !== null) return;
  if (isWindows(platform)) {
    runSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
    });
    return;
  }
  try {
    process.kill(-child.pid, signal);
  } catch {
    child.kill(signal);
  }
};

export const runProcess = (
  spec: ProcessSpec,
  options: ProcessOptions = {},
): Promise<ProcessEnd> =>
  new Promise((resolve) => {
    if (spec.signal.aborted) {
      resolve({ code: null, spawnError: null, timedOut: false, aborted: true, stderrTail: '' });
      return;
    }
    const platform = options.platform ?? process.platform;
    const baseEnv = options.env ?? process.env;
    const home = options.home ?? baseEnv.HOME ?? homedir();
    const env = buildEnv(baseEnv, agentPath(baseEnv, home, platform), spec.env, platform);
    const spawnChild = options.spawnProcess ?? spawn;
    const runSync = options.spawnSyncProcess ?? spawnSync;
    const child = spawnChild(spec.command, [...spec.args], {
      cwd: spec.cwd,
      env,
      detached: !isWindows(platform),
      windowsHide: isWindows(platform),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stderrTail = '';
    let timedOut = false;
    let aborted = false;
    let spawnError: string | null = null;
    let killTimer: NodeJS.Timeout | null = null;
    const stop = (): void => {
      killTree(child, 'SIGTERM', platform, runSync);
      if (killTimer !== null) clearTimeout(killTimer);
      killTimer = setTimeout(() => {
        killTimer = null;
        killTree(child, 'SIGKILL', platform, runSync);
      }, GRACE_MS);
      killTimer.unref();
    };
    const timer = setTimeout(() => {
      timedOut = true;
      stop();
    }, spec.timeoutMs);
    const onAbort = (): void => {
      aborted = true;
      stop();
    };
    spec.signal.addEventListener('abort', onAbort, { once: true });
    child.on('error', (error) => {
      spawnError = error.message;
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      stderrTail = (stderrTail + chunk).slice(-STDERR_TAIL);
    });
    createInterface({ input: child.stdout }).on('line', spec.onLine);
    spec.onStart?.(child);
    child.on('close', (code) => {
      clearTimeout(timer);
      if (killTimer !== null) clearTimeout(killTimer);
      spec.signal.removeEventListener('abort', onAbort);
      resolve({ code, spawnError, timedOut, aborted, stderrTail });
    });
  });
