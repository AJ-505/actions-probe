import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess, type SpawnOptions } from 'node:child_process';
import { test } from 'node:test';
import { buildEnv, killTree, runProcess } from '../../src/drivers/process.ts';

type FakeChild = Pick<ChildProcess, 'pid' | 'exitCode' | 'kill'>;

const fakeChild = (pid: number | undefined, exitCode: number | null = null) => {
  const signals: Array<NodeJS.Signals | number | undefined> = [];
  const child: FakeChild = {
    pid,
    exitCode,
    kill: (signal?: NodeJS.Signals | number) => {
      signals.push(signal);
      return true;
    },
  };
  return { child, signals };
};

const fakeSync = () => {
  const calls: Array<{ command: string; args: readonly string[]; options: unknown }> = [];
  const sync = ((command: string, args: readonly string[], options: unknown) => {
    calls.push({ command, args, options });
    return { pid: 0, output: [], stdout: '', stderr: '', status: 0, signal: null };
  }) as unknown as typeof spawnSync;
  return { calls, sync };
};

test('buildEnv keeps one Path key on Windows when an override is present', () => {
  const env = buildEnv(
    { Path: 'C:\\old', SystemRoot: 'C:\\Windows' },
    'C:\\agent',
    { Path: 'C:\\custom' },
    'win32',
  );
  assert.deepEqual(env, { Path: 'C:\\custom', SystemRoot: 'C:\\Windows' });
});

test('buildEnv collapses duplicate Windows Path keys into one', () => {
  const env = buildEnv(
    { PATH: 'C:\\one', Path: 'C:\\two', USERPROFILE: 'C:\\Users\\a' },
    'C:\\agent',
    undefined,
    'win32',
  );
  assert.deepEqual(env, { PATH: 'C:\\agent', USERPROFILE: 'C:\\Users\\a' });
});

test('buildEnv defaults to Path on Windows when no path key exists', () => {
  assert.deepEqual(buildEnv({}, 'C:\\agent', undefined, 'win32'), { Path: 'C:\\agent' });
  assert.deepEqual(buildEnv({}, 'C:\\agent', { Path: 'C:\\override' }, 'win32'), {
    Path: 'C:\\override',
  });
});

test('buildEnv keeps POSIX PATH behavior unchanged', () => {
  assert.deepEqual(
    buildEnv({ PATH: '/old', HOME: '/home/user' }, '/agent', undefined, 'linux'),
    { HOME: '/home/user', PATH: '/agent' },
  );
  assert.deepEqual(
    buildEnv({ PATH: '/old', HOME: '/home/user' }, '/agent', { PATH: '/override' }, 'linux'),
    { HOME: '/home/user', PATH: '/override' },
  );
});

test('killTree uses taskkill on Windows with hidden console and no fallback kill', () => {
  const child = fakeChild(4242);
  const sync = fakeSync();
  killTree(child.child, 'SIGTERM', 'win32', sync.sync);
  assert.deepEqual(sync.calls, [
    {
      command: 'taskkill',
      args: ['/pid', '4242', '/T', '/F'],
      options: { windowsHide: true, stdio: 'ignore' },
    },
  ]);
  assert.deepEqual(child.signals, []);
});

test('killTree on Windows does nothing for an already exited child', () => {
  const child = fakeChild(4242, 0);
  const sync = fakeSync();
  killTree(child.child, 'SIGTERM', 'win32', sync.sync);
  assert.deepEqual(sync.calls, []);
  assert.deepEqual(child.signals, []);
});

test('killTree falls back to child.kill on POSIX when the process group is gone', () => {
  const child = fakeChild(2147483647);
  const sync = fakeSync();
  killTree(child.child, 'SIGTERM', 'linux', sync.sync);
  assert.deepEqual(sync.calls, []);
  assert.deepEqual(child.signals, ['SIGTERM']);
});

test('runProcess on Windows spawns hidden without detached and keeps one path key', async () => {
  let seen: SpawnOptions | undefined;
  const spawnProcess = ((command: string, args: readonly string[], options: SpawnOptions) => {
    seen = options;
    return spawn(command, args, options);
  }) as unknown as typeof spawn;
  const sync = fakeSync();
  const end = await runProcess(
    {
      command: process.execPath,
      args: ['-e', 'process.exit(0)'],
      cwd: process.cwd(),
      env: { Path: 'C:\\custom' },
      timeoutMs: 5000,
      signal: new AbortController().signal,
      onLine: () => {},
    },
    {
      platform: 'win32',
      env: { Path: 'C:\\base', HOME: process.env.HOME ?? '/tmp' },
      home: process.env.HOME ?? '/tmp',
      spawnProcess,
      spawnSyncProcess: sync.sync,
    },
  );
  assert.equal(end.code, 0);
  assert.equal(end.spawnError, null);
  assert.equal(seen?.detached, false);
  assert.equal(seen?.windowsHide, true);
  const env = seen?.env ?? {};
  assert.deepEqual(
    Object.keys(env).filter((key) => key.toUpperCase() === 'PATH'),
    ['Path'],
  );
  assert.equal(env.Path, 'C:\\custom');
});

test('runProcess on POSIX spawns detached with windowsHide off', async () => {
  let seen: SpawnOptions | undefined;
  const spawnProcess = ((command: string, args: readonly string[], options: SpawnOptions) => {
    seen = options;
    return spawn(command, args, options);
  }) as unknown as typeof spawn;
  const end = await runProcess(
    {
      command: process.execPath,
      args: ['-e', 'process.exit(0)'],
      cwd: process.cwd(),
      timeoutMs: 5000,
      signal: new AbortController().signal,
      onLine: () => {},
    },
    {
      platform: 'linux',
      env: { PATH: '/usr/bin', HOME: process.env.HOME ?? '/tmp' },
      home: process.env.HOME ?? '/tmp',
      spawnProcess,
    },
  );
  assert.equal(end.code, 0);
  assert.equal(seen?.detached, true);
  assert.equal(seen?.windowsHide, false);
});

test('aborting on Windows terminates the process tree with taskkill', async () => {
  const controller = new AbortController();
  const syncCalls: Array<{ command: string; args: readonly string[]; options: unknown }> = [];
  let childProcess: ChildProcess | undefined;
  let childPid: number | undefined;
  const spawnSyncProcess = ((command: string, args: readonly string[], options: unknown) => {
    syncCalls.push({ command, args, options });
    childProcess?.kill('SIGKILL');
    return { pid: 0, output: [], stdout: '', stderr: '', status: 0, signal: null };
  }) as unknown as typeof spawnSync;
  const end = await runProcess(
    {
      command: process.execPath,
      args: ['-e', 'process.stdout.write("ready\\n"); setInterval(() => {}, 1000);'],
      cwd: process.cwd(),
      timeoutMs: 10_000,
      signal: controller.signal,
      onLine: (line) => {
        if (line === 'ready') controller.abort();
      },
      onStart: (child) => {
        childProcess = child;
        childPid = child.pid;
      },
    },
    { platform: 'win32', spawnSyncProcess },
  );
  assert.equal(end.aborted, true);
  assert.ok(childPid !== undefined);
  assert.deepEqual(syncCalls[0], {
    command: 'taskkill',
    args: ['/pid', String(childPid), '/T', '/F'],
    options: { windowsHide: true, stdio: 'ignore' },
  });
});
