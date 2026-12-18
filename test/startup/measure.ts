import { spawnSync } from 'node:child_process';

export type Stats = { readonly min: number; readonly median: number; readonly p90: number };

export type Measured = {
  readonly wall: Stats;
  readonly cpu: Stats;
  readonly failures: readonly string[];
};

export type Probe = {
  readonly args: readonly string[];
  readonly exit: number;
};

const percentile = (sorted: readonly number[], fraction: number): number =>
  sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))] ?? Number.NaN;

const stats = (values: readonly number[]): Stats => {
  const sorted = values.toSorted((left, right) => left - right);
  return {
    min: sorted[0] ?? Number.NaN,
    median: percentile(sorted, 0.5),
    p90: percentile(sorted, 0.9),
  };
};

const TIMED =
  'TIMEFORMAT="%3U %3S"; { time "$@" >/dev/null 2>/dev/null; } 2>&1; echo "exit $?" >&2';

const wallOnce = (binary: string, probe: Probe, env: NodeJS.ProcessEnv) => {
  const started = process.hrtime.bigint();
  const ran = spawnSync(binary, [...probe.args], {
    env,
    stdio: 'ignore',
    timeout: 10_000,
  });
  const wall = Number(process.hrtime.bigint() - started) / 1e6;
  return { wall, exit: ran.error === undefined ? (ran.status ?? Number.NaN) : Number.NaN };
};

const cpuOnce = (binary: string, probe: Probe, env: NodeJS.ProcessEnv) => {
  const ran = spawnSync('bash', ['-c', TIMED, 'bash', binary, ...probe.args], {
    env,
    encoding: 'utf8',
    timeout: 10_000,
  });
  const [user = Number.NaN, system = Number.NaN] = ran.stdout.trim().split(' ').map(Number);
  const exit = Number(/exit (\d+)/u.exec(ran.stderr)?.[1] ?? Number.NaN);
  return { cpu: (user + system) * 1000, exit };
};

export const measure = (
  binary: string,
  probe: Probe,
  env: NodeJS.ProcessEnv,
  runs: number,
  warmup: number,
): Measured => {
  const wall: number[] = [];
  const cpu: number[] = [];
  const failures: string[] = [];
  for (let index = 0; index < runs + warmup; index += 1) {
    const wallSample = wallOnce(binary, probe, env);
    const cpuSample = cpuOnce(binary, probe, env);
    if (wallSample.exit !== probe.exit) {
      failures.push(`run ${index} exited ${wallSample.exit}, expected ${probe.exit}`);
    }
    if (cpuSample.exit !== probe.exit) {
      failures.push(`run ${index} timed exit ${cpuSample.exit}, expected ${probe.exit}`);
    }
    if (index < warmup) continue;
    wall.push(wallSample.wall);
    cpu.push(cpuSample.cpu);
  }
  return { wall: stats(wall), cpu: stats(cpu), failures };
};
