import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, loadavg, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { measure, type Probe } from './measure.ts';

const BINARY = resolve(process.env.FREECODE_BINARY ?? 'dist/freecode');
const CPU_MEDIAN_MS = 100;
const WALL_MEDIAN_MS = 150;
const WALL_P90_MS = 250;
const RUNS = 12;
const WARMUP = 2;

const hostContended = (): boolean => {
  const cores = cpus().length;
  const load = loadavg()[0] ?? 0;
  return load > cores;
};

const PROBES: Readonly<Record<string, Probe>> = {
  freecode: { args: [], exit: 0 },
  'tui --help': { args: ['tui', '--help'], exit: 0 },
  'tui --tty --help': { args: ['tui', '--tty', '--help'], exit: 0 },
  '--tty': { args: ['--tty'], exit: 2 },
  '--version': { args: ['--version'], exit: 0 },
  '--help': { args: ['--help'], exit: 0 },
  '--nope': { args: ['--nope'], exit: 2 },
  route: { args: ['route'], exit: 0 },
  'route plan': { args: ['route', '--role', 'plan', '--at', '2026-12-14T10:00:00Z'], exit: 0 },
  'run --help': { args: ['run', '--help'], exit: 0 },
  'status --help': { args: ['status', '--help'], exit: 0 },
  'models --help': { args: ['models', '--help'], exit: 0 },
  'tiers --help': { args: ['tiers', '--help'], exit: 0 },
  'sim --help': { args: ['sim', '--help'], exit: 0 },
  'setup --help': { args: ['setup', '--help'], exit: 0 },
  'doctor --help': { args: ['doctor', '--help'], exit: 0 },
  'history --help': { args: ['history', '--help'], exit: 0 },
};

const COMMAND_PROBES: Readonly<Record<string, string>> = {
  tui: 'tui --help',
  run: 'run --help',
  status: 'status --help',
  route: 'route',
  models: 'models --help',
  tiers: 'tiers --help',
  sim: 'sim --help',
  setup: 'setup --help',
  doctor: 'doctor --help',
  history: 'history --help',
};

const sandbox = mkdtempSync(join(tmpdir(), 'freecode-startup-'));
after(() => rmSync(sandbox, { recursive: true, force: true }));
mkdirSync(join(sandbox, 'data', 'freecode'), { recursive: true });
writeFileSync(
  join(sandbox, 'data', 'freecode', 'opencode-credentials.txt'),
  'OpenCode Console  Default  stored\nNVIDIA NIM  NVIDIA NIM  stored\nOpenRouter  OpenRouter  stored\nGoogle  Google  stored\nGroq  Groq  stored\n',
);

const slowOpencode = (): string => {
  const bin = join(sandbox, 'bin');
  mkdirSync(bin, { recursive: true });
  const script = join(bin, 'opencode');
  writeFileSync(script, '#!/bin/sh\nsleep 5\necho "slow fake opencode"\n');
  chmodSync(script, 0o755);
  const agy = join(bin, 'agy');
  writeFileSync(agy, '#!/bin/sh\necho "fake agy"\n');
  chmodSync(agy, 0o755);
  return bin;
};

const env: NodeJS.ProcessEnv = {
  PATH: `${slowOpencode()}:/usr/bin:/bin`,
  HOME: sandbox,
  XDG_CONFIG_HOME: join(sandbox, 'config'),
  XDG_DATA_HOME: join(sandbox, 'data'),
  NO_COLOR: '1',
  TERM: 'dumb',
};

test('the compiled binary exists (run pnpm build first)', () => {
  assert.ok(existsSync(BINARY), `${BINARY} is missing`);
});

test('every command in --help has a startup probe', () => {
  const help = spawnSync(BINARY, ['--help'], { env, encoding: 'utf8' }).stdout;
  const section = help.split('Commands:')[1] ?? '';
  const listed = [...section.matchAll(/^ {2}([a-z]+)\s/gmu)].map((match) => match[1]);
  const missing = listed.filter(
    (name) => name !== undefined && !Object.hasOwn(COMMAND_PROBES, name),
  );
  assert.deepEqual(missing, [], `add a startup probe for: ${missing.join(', ')}`);
  const orphaned = Object.values(COMMAND_PROBES).filter((probe) => !Object.hasOwn(PROBES, probe));
  assert.deepEqual(orphaned, [], `these probes do not exist: ${orphaned.join(', ')}`);
});

for (const [label, probe] of Object.entries(PROBES)) {
  test(`${label} starts inside the budget`, (context) => {
    if (hostContended()) {
      context.skip(
        `host is busy: load ${(loadavg()[0] ?? 0).toFixed(2)} on ${cpus().length} cores`,
      );
      return;
    }
    const result = measure(BINARY, probe, env, RUNS, WARMUP);
    context.diagnostic(
      `wall median ${result.wall.median.toFixed(0)} p90 ${result.wall.p90.toFixed(0)} · cpu median ${result.cpu.median.toFixed(0)} ms`,
    );
    assert.deepEqual(result.failures, []);
    assert.ok(
      result.cpu.median <= CPU_MEDIAN_MS,
      `cpu median ${result.cpu.median} ms > ${CPU_MEDIAN_MS} ms`,
    );
    assert.ok(
      result.wall.median <= WALL_MEDIAN_MS,
      `wall median ${result.wall.median} ms > ${WALL_MEDIAN_MS} ms`,
    );
    assert.ok(result.wall.p90 <= WALL_P90_MS, `wall p90 ${result.wall.p90} ms > ${WALL_P90_MS} ms`);
  });
}
