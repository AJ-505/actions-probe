import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { err, ok, type Result } from '../core/result.ts';

export type JournalKind =
  'task' | 'route' | 'text' | 'tool' | 'usage' | 'failure' | 'handoff' | 'done';

export type JournalEntry = {
  readonly seq: number;
  readonly session: string;
  readonly at: number;
  readonly kind: JournalKind;
  readonly lane: string | null;
  readonly data: string;
};

export type LaneHealth = {
  readonly health: number;
  readonly breakerUntil: number | null;
  readonly calls: number;
};

export type SessionRow = {
  readonly id: string;
  readonly task: string;
  readonly cwd: string;
  readonly startedAt: number;
  readonly status: string;
};

export type Store = {
  readonly recordUse: (bucket: string, at: number, units: number) => void;
  readonly usedSince: (bucket: string, from: number) => number;
  readonly markSpent: (bucket: string, until: number) => void;
  readonly spentUntil: (bucket: string, now: number) => number | null;
  readonly recordOutcome: (lane: string, success: boolean) => void;
  readonly openBreaker: (lane: string, until: number) => void;
  readonly laneHealth: (lane: string, now: number) => LaneHealth;
  readonly startSession: (session: SessionRow) => void;
  readonly finishSession: (id: string, status: string) => void;
  readonly sessions: (limit: number) => SessionRow[];
  readonly append: (entry: Omit<JournalEntry, 'seq'>) => number;
  readonly journal: (session: string) => JournalEntry[];
  readonly close: () => void;
};

const SCHEMA = `
create table if not exists bucket_use (bucket text not null, at integer not null, units real not null);
create index if not exists bucket_use_at on bucket_use (bucket, at);
create table if not exists bucket_spent (bucket text primary key, until integer not null);
create table if not exists lane_health (
  lane text primary key, health real not null, calls integer not null, breaker_until integer
);
create table if not exists sessions (
  id text primary key, task text not null, cwd text not null, started_at integer not null, status text not null
);
create table if not exists journal (
  seq integer primary key autoincrement, session text not null, at integer not null,
  kind text not null, lane text, data text not null
);
create index if not exists journal_session on journal (session, seq);
`;

const HEALTH_WEIGHT = 0.3;

const numberOf = (value: unknown, fallback: number): number =>
  typeof value === 'number' ? value : fallback;

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');

const nullableNumber = (value: unknown): number | null =>
  typeof value === 'number' ? value : null;

const JOURNAL_KINDS: readonly JournalKind[] = [
  'task',
  'route',
  'text',
  'tool',
  'usage',
  'failure',
  'handoff',
  'done',
];

const kindOf = (value: unknown): JournalKind =>
  JOURNAL_KINDS.find((kind) => kind === value) ?? 'text';

const build = (db: DatabaseSync): Store => {
  const one = (sql: string, ...params: SQLInputValue[]): Record<string, unknown> | undefined =>
    db.prepare(sql).get(...params);
  const run = (sql: string, ...params: SQLInputValue[]): void => {
    db.prepare(sql).run(...params);
  };
  return {
    recordUse: (bucket, at, units) =>
      run('insert into bucket_use (bucket, at, units) values (?, ?, ?)', bucket, at, units),
    usedSince: (bucket, from) =>
      numberOf(
        one(
          'select coalesce(sum(units), 0) as used from bucket_use where bucket = ? and at >= ?',
          bucket,
          from,
        )?.used,
        0,
      ),
    markSpent: (bucket, until) =>
      run(
        'insert into bucket_spent (bucket, until) values (?, ?) on conflict (bucket) do update set until = excluded.until',
        bucket,
        until,
      ),
    spentUntil: (bucket, now) =>
      nullableNumber(
        one('select until from bucket_spent where bucket = ? and until > ?', bucket, now)?.until,
      ),
    recordOutcome: (lane, success) => {
      const sample = success ? 1 : 0;
      run(
        `insert into lane_health (lane, health, calls, breaker_until) values (?, ?, 1, null)
         on conflict (lane) do update set health = health * ? + ? * ?, calls = calls + 1`,
        lane,
        1 - HEALTH_WEIGHT + HEALTH_WEIGHT * sample,
        1 - HEALTH_WEIGHT,
        HEALTH_WEIGHT,
        sample,
      );
    },
    openBreaker: (lane, until) =>
      run(
        `insert into lane_health (lane, health, calls, breaker_until) values (?, 1, 0, ?)
         on conflict (lane) do update set breaker_until = excluded.breaker_until`,
        lane,
        until,
      ),
    laneHealth: (lane, now) => {
      const row = one('select health, calls, breaker_until from lane_health where lane = ?', lane);
      const breaker = nullableNumber(row?.breaker_until);
      return {
        health: numberOf(row?.health, 1),
        calls: numberOf(row?.calls, 0),
        breakerUntil: breaker !== null && breaker > now ? breaker : null,
      };
    },
    startSession: (session) =>
      run(
        'insert into sessions (id, task, cwd, started_at, status) values (?, ?, ?, ?, ?)',
        session.id,
        session.task,
        session.cwd,
        session.startedAt,
        session.status,
      ),
    finishSession: (id, status) => run('update sessions set status = ? where id = ?', status, id),
    sessions: (limit) =>
      db
        .prepare(
          'select id, task, cwd, started_at, status from sessions order by started_at desc limit ?',
        )
        .all(limit)
        .map((row) => ({
          id: textOf(row.id),
          task: textOf(row.task),
          cwd: textOf(row.cwd),
          startedAt: numberOf(row.started_at, 0),
          status: textOf(row.status),
        })),
    append: (entry) =>
      Number(
        db
          .prepare('insert into journal (session, at, kind, lane, data) values (?, ?, ?, ?, ?)')
          .run(entry.session, entry.at, entry.kind, entry.lane, entry.data).lastInsertRowid,
      ),
    journal: (session) =>
      db
        .prepare(
          'select seq, session, at, kind, lane, data from journal where session = ? order by seq',
        )
        .all(session)
        .map((row) => ({
          seq: numberOf(row.seq, 0),
          session: textOf(row.session),
          at: numberOf(row.at, 0),
          kind: kindOf(row.kind),
          lane: typeof row.lane === 'string' ? row.lane : null,
          data: textOf(row.data),
        })),
    close: () => db.close(),
  };
};

export const openStore = (path: string): Result<Store, string> => {
  try {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    const db = new DatabaseSync(path);
    db.exec('pragma journal_mode = wal; pragma busy_timeout = 3000;');
    db.exec(SCHEMA);
    return ok(build(db));
  } catch (error) {
    return err(`cannot open the state database at ${path}: ${String(error)}`);
  }
};
