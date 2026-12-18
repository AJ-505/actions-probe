import type { Lane, Role } from '../catalog/lanes.ts';
import type { Failure } from '../drivers/failure.ts';
import type { DriverEvent, Turn, TurnInput } from '../drivers/types.ts';
import { route, type Decision, type Policy } from '../engine/route.ts';
import { MINUTE, HOUR, nextReset } from '../engine/time.ts';
import type { GitSnapshot } from '../handoff/git.ts';
import { quietFailure } from '../handoff/note.ts';
import { renderPacket } from '../handoff/packet.ts';
import type { Catalog } from '../state/catalog.ts';
import type { Store } from '../state/store.ts';
import { worldFrom, type Readiness } from '../state/world.ts';

export type SessionEvent =
  | { readonly kind: 'route'; readonly role: Role; readonly decision: Decision }
  | { readonly kind: 'driver'; readonly lane: string; readonly event: DriverEvent }
  | {
      readonly kind: 'failure';
      readonly lane: string;
      readonly failure: Failure;
      readonly action: string;
    }
  | {
      readonly kind: 'handoff';
      readonly from: string;
      readonly to: string;
      readonly bytes: number;
      readonly failure: Failure;
    }
  | { readonly kind: 'turn'; readonly role: Role; readonly lane: string; readonly turn: Turn };

export type SessionDeps = {
  readonly store: Store;
  readonly catalog: Catalog;
  readonly policy: Policy;
  readonly readiness: Readiness;
  readonly clock: () => number;
  readonly sleep: (ms: number) => Promise<void>;
  readonly runTurn: (input: TurnInput) => Promise<Turn>;
  readonly git: (cwd: string) => GitSnapshot;
  readonly newId: () => string;
};

export type SessionRequest = {
  readonly task: string;
  readonly cwd: string;
  readonly plan: boolean;
  readonly review: boolean;
  readonly maxHandoffs: number;
  readonly timeoutMs: number;
  readonly signal: AbortSignal;
  readonly onEvent: (event: SessionEvent) => void;
};

export type SessionOutcome = 'done' | 'stopped' | 'exhausted' | 'failed';

export type SessionResult = {
  readonly id: string;
  readonly outcome: SessionOutcome;
  readonly lane: string | null;
  readonly text: string;
  readonly plan: string | null;
  readonly review: string | null;
  readonly handoffs: number;
  readonly message: string;
};

type Step = {
  readonly role: Role;
  readonly lane: Lane;
  readonly turn: Turn;
};

type Attempt =
  | { readonly kind: 'ok'; readonly step: Step; readonly handoffs: number }
  | { readonly kind: 'none'; readonly message: string }
  | { readonly kind: 'stopped' }
  | {
      readonly kind: 'failed';
      readonly message: string;
      readonly handoffs: number;
      readonly lane: string | null;
    };

const BREAKER_MS: Readonly<Record<Failure['shape'], number>> = {
  spent: HOUR,
  rate: MINUTE,
  capacity: 10 * MINUTE,
  auth: 24 * HOUR,
  crash: 10 * MINUTE,
  timeout: 10 * MINUTE,
  empty: 10 * MINUTE,
  stopped: 0,
};

const familyOf = (catalog: Catalog, lane: Lane | null): string | null =>
  catalog.models.models.find((model) => model.id === lane?.model)?.family ?? null;

const contextOf = (catalog: Catalog, lane: Lane): number =>
  catalog.models.models.find((model) => model.id === lane.model)?.contextTokens ?? 128_000;

const clock = (at: number): string => new Date(at).toISOString().slice(11, 16);

const noLaneMessage = (decision: Decision): string => {
  const reasons = decision.candidates
    .filter((candidate) => candidate.rejected !== null)
    .slice(0, 4)
    .map((candidate) => `${candidate.label}: ${candidate.rejected}`);
  return [`No free lane can do ${decision.role} now.`, ...reasons].join('\n');
};

export const createSession = (deps: SessionDeps, request: SessionRequest) => {
  const id = deps.newId();
  const journal = (
    kind: Parameters<Store['append']>[0]['kind'],
    lane: string | null,
    data: string,
  ): void => {
    deps.store.append({ session: id, at: deps.clock(), kind, lane, data });
  };

  const compute = (
    role: Role,
    currentLane: string | null,
    midTask: boolean,
    avoidFamily: string | null,
  ): Decision => {
    const now = deps.clock();
    const world = worldFrom({
      store: deps.store,
      lanes: deps.catalog.lanes,
      models: deps.catalog.models.models,
      scores: deps.catalog.scores,
      readiness: deps.readiness,
      now,
    });
    return route(deps.policy, world, { role, now, currentLane, midTask, avoidFamily });
  };

  const charge = (lane: Lane, turn: Turn): void => {
    const now = deps.clock();
    for (const bucket of deps.catalog.lanes.buckets.filter((entry) =>
      lane.buckets.includes(entry.id),
    )) {
      if (turn.requests > 0)
        deps.store.recordUse(bucket.id, now, turn.requests * bucket.unitsPerRequest);
    }
    const shape = turn.failure?.shape;
    if (shape !== 'rate' && shape !== 'spent' && shape !== 'stopped')
      deps.store.recordOutcome(lane.id, turn.failure === null);
  };

  const penalize = (lane: Lane, failure: Failure): string => {
    const now = deps.clock();
    if (failure.shape === 'spent') {
      const buckets = deps.catalog.lanes.buckets.filter(
        (bucket) => lane.buckets.includes(bucket.id) && bucket.window.kind !== 'minute',
      );
      for (const bucket of buckets) {
        const until =
          failure.retryAfterMs === null
            ? nextReset(bucket.window, now)
            : now + failure.retryAfterMs;
        deps.store.markSpent(bucket.id, until);
      }
      if (buckets.length > 0)
        return `marked ${buckets.map((bucket) => bucket.id).join(', ')} spent`;
    }
    const until = now + (failure.retryAfterMs ?? BREAKER_MS[failure.shape]);
    if (failure.shape === 'rate') {
      const buckets = deps.catalog.lanes.buckets.filter(
        (bucket) => lane.buckets.includes(bucket.id) && bucket.window.kind !== 'minute',
      );
      for (const bucket of buckets) deps.store.markSpent(bucket.id, until);
    }
    deps.store.openBreaker(lane.id, until);
    return `paused ${lane.label} until ${clock(until)} UTC`;
  };

  const drive = async (role: Role, lane: Lane, prompt: string): Promise<Turn> => {
    journal('task', lane.id, `${role}: ${prompt.slice(0, 2000)}`);
    const turn = await deps.runTurn({
      lane,
      prompt,
      cwd: request.cwd,
      timeoutMs: request.timeoutMs,
      signal: request.signal,
      onEvent: (event) => {
        request.onEvent({ kind: 'driver', lane: lane.id, event });
        if (event.kind === 'text') journal('text', lane.id, event.text);
        if (event.kind === 'tool' && (event.status === 'completed' || event.status === 'failed')) {
          journal('tool', lane.id, `${event.name} ${event.status}: ${event.detail}`.slice(0, 400));
        }
      },
    });
    charge(lane, turn);
    request.onEvent({ kind: 'turn', role, lane: lane.id, turn });
    return turn;
  };

  const packet = (from: Lane, to: Lane, reason: string): string =>
    renderPacket({
      session: id,
      task: request.task,
      reason,
      from: from.label,
      to: to.label,
      createdAt: deps.clock(),
      journal: deps.store.journal(id),
      git: deps.git(request.cwd),
      tight: contextOf(deps.catalog, to) < 64_000,
    });

  const attempt = async (
    role: Role,
    prompt: string,
    avoidFamily: string | null,
  ): Promise<Attempt> => {
    let previous: { readonly lane: Lane; readonly failure: Failure } | null = null;
    let handoffs = 0;
    for (let tries = 0; tries <= request.maxHandoffs; tries += 1) {
      const currentLane = previous?.lane.id ?? null;
      const avoiding =
        previous !== null && role === 'execute' && avoidFamily === null
          ? familyOf(deps.catalog, previous.lane)
          : avoidFamily;
      let decision = compute(role, currentLane, previous !== null, avoiding);
      if (decision.chosen === null && previous !== null && avoiding !== avoidFamily) {
        decision = compute(role, currentLane, previous !== null, avoidFamily);
      }
      request.onEvent({ kind: 'route', role, decision });
      journal(
        'route',
        decision.chosen?.lane ?? null,
        `${role}: ${decision.chosen?.label ?? 'none'}`,
      );
      const chosen: Lane | undefined = deps.catalog.lanes.lanes.find(
        (lane) => lane.id === decision.chosen?.lane,
      );
      if (chosen === undefined) {
        const message = noLaneMessage(decision);
        return previous === null
          ? { kind: 'none', message }
          : { kind: 'failed', message, handoffs, lane: previous.lane.id };
      }
      if (request.signal.aborted) return { kind: 'stopped' };
      const previousLane = previous;
      let input = prompt;
      if (previousLane !== null && previousLane.lane.id !== chosen.id) {
        input = packet(previousLane.lane, chosen, previousLane.failure.message);
        handoffs += 1;
        request.onEvent({
          kind: 'handoff',
          from: previousLane.lane.id,
          to: chosen.id,
          bytes: Buffer.byteLength(input),
          failure: previousLane.failure,
        });
        journal(
          'handoff',
          chosen.id,
          `${previousLane.lane.label} to ${chosen.label}: ${previousLane.failure.shape}`,
        );
      }
      const turn = await drive(role, chosen, input);
      if (turn.failure === null)
        return { kind: 'ok', step: { role, lane: chosen, turn }, handoffs };
      if (turn.failure.shape === 'stopped') return { kind: 'stopped' };
      journal('failure', chosen.id, `${turn.failure.shape}: ${turn.failure.message}`);
      previous = { lane: chosen, failure: turn.failure };
      const action = penalize(chosen, turn.failure);
      if (!quietFailure(turn.failure)) {
        request.onEvent({
          kind: 'failure',
          lane: chosen.id,
          failure: turn.failure,
          action,
        });
      }
    }
    const noun = handoffs === 1 ? 'handoff' : 'handoffs';
    return {
      kind: 'failed',
      message: `handoff limit reached after ${handoffs} ${noun}`,
      handoffs,
      lane: previous?.lane.id ?? null,
    };
  };

  const run = async (): Promise<SessionResult> => {
    deps.store.startSession({
      id,
      task: request.task,
      cwd: request.cwd,
      startedAt: deps.clock(),
      status: 'running',
    });
    journal('task', null, request.task);
    const finish = (result: Omit<SessionResult, 'id'>): SessionResult => {
      deps.store.finishSession(id, result.outcome);
      journal('done', result.lane, `${result.outcome}: ${result.message}`);
      return { id, ...result };
    };
    const base = { text: '', plan: null, review: null, handoffs: 0, lane: null };
    let planText: string | null = null;
    let planHandoffs = 0;
    if (request.plan) {
      const planned = await attempt('plan', planPrompt(request.task), null);
      if (planned.kind === 'stopped')
        return finish({ ...base, outcome: 'stopped', message: 'stopped by the user' });
      planText = planned.kind === 'ok' ? planned.step.turn.text.trim() : null;
      planHandoffs = planned.kind === 'ok' ? planned.handoffs : 0;
    }
    const executed = await attempt('execute', executePrompt(request.task, planText), null);
    if (executed.kind === 'stopped')
      return finish({
        ...base,
        plan: planText,
        outcome: 'stopped',
        message: 'stopped by the user',
      });
    if (executed.kind === 'none')
      return finish({ ...base, plan: planText, outcome: 'exhausted', message: executed.message });
    if (executed.kind === 'failed') {
      return finish({
        ...base,
        plan: planText,
        outcome: 'failed',
        message: executed.message,
        handoffs: executed.handoffs,
        lane: executed.lane,
      });
    }
    const { lane, turn } = executed.step;
    let reviewText: string | null = null;
    let reviewHandoffs = 0;
    if (request.review) {
      const reviewed = await attempt(
        'review',
        reviewPrompt(request.task),
        familyOf(deps.catalog, lane),
      );
      reviewText = reviewed.kind === 'ok' ? reviewed.step.turn.text.trim() : null;
      reviewHandoffs = reviewed.kind === 'ok' ? reviewed.handoffs : 0;
    }
    return finish({
      outcome: 'done',
      lane: lane.id,
      text: turn.text.trim(),
      plan: planText,
      review: reviewText,
      handoffs: executed.handoffs + planHandoffs + reviewHandoffs,
      message: `done on ${lane.label}`,
    });
  };

  return { id, run };
};

export const planPrompt = (task: string): string =>
  [
    'Write a short, numbered plan for the coding task below. Read the code you need first.',
    'Do not edit any file. Name the files to change and the checks that prove the task is done.',
    '',
    `Task: ${task}`,
  ].join('\n');

export const executePrompt = (task: string, plan: string | null): string =>
  plan === null || plan === ''
    ? task
    : `${task}\n\nA planner model wrote this plan. Use it as a guide, not as law:\n\n${plan}`;

export const reviewPrompt = (task: string): string =>
  [
    'Review the uncommitted changes in this repository (run git diff). Do not edit any file.',
    'Report each real defect with the file, the line, and why it is wrong. Say "no defects found" if there are none.',
    '',
    `The task was: ${task}`,
  ].join('\n');
