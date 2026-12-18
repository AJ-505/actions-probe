import type { ChildProcess } from 'node:child_process';
import { at, isRecord, listAt, numberAt, textAt } from '../core/pick.ts';
import { parseJson } from '../core/schema.ts';
import { endFailure } from './end.ts';
import { classify, type Failure } from './failure.ts';
import { killTree, runProcess } from './process.ts';
import { absorb, emptyTally, type DriverEvent, type Turn, type TurnInput } from './types.ts';

export type AcpMessage =
  | {
      readonly kind: 'response';
      readonly id: number;
      readonly result: unknown;
      readonly error: Failure | null;
    }
  | {
      readonly kind: 'request';
      readonly id: number | string;
      readonly method: string;
      readonly params: unknown;
    }
  | { readonly kind: 'update'; readonly events: readonly DriverEvent[] }
  | { readonly kind: 'other' };

const ACP_SPENT = -32003;
const ACP_AUTH = -32000;

const acpFailure = (error: unknown): Failure => {
  const code = numberAt(error, 'code');
  const message = textAt(error, 'message') ?? 'agent error';
  const detail = textAt(error, 'data', 'message') ?? textAt(error, 'data') ?? '';
  const reset = textAt(error, 'data', 'resetsAt');
  const retryAfterMs = reset === null ? null : Math.max(0, Date.parse(reset) - Date.now());
  if (code === ACP_SPENT) return { shape: 'spent', message, status: null, retryAfterMs };
  if (code === ACP_AUTH) return { shape: 'auth', message, status: null, retryAfterMs: null };
  return classify({
    type: 'acp',
    message: `${message} ${detail}`.trim(),
    status: null,
    retryAfterMs,
  });
};

const contentText = (update: unknown): string => {
  const direct = textAt(update, 'content', 'text');
  if (direct !== null) return direct;
  return listAt(update, 'content')
    .map((block) => textAt(block, 'text') ?? textAt(block, 'content', 'text') ?? '')
    .join('');
};

export const updateEvents = (update: unknown): DriverEvent[] => {
  switch (textAt(update, 'sessionUpdate')) {
    case 'agent_message_chunk':
      return [{ kind: 'text', text: contentText(update) }];
    case 'agent_thought_chunk':
      return [{ kind: 'thought', text: contentText(update) }];
    case 'tool_call':
    case 'tool_call_update':
      return [
        {
          kind: 'tool',
          id: textAt(update, 'toolCallId') ?? '',
          name: textAt(update, 'kind') ?? textAt(update, 'name') ?? 'tool',
          status: textAt(update, 'status') ?? 'pending',
          detail: textAt(update, 'title') ?? '',
        },
      ];
    default:
      return [];
  }
};

export const acpMessage = (line: string): AcpMessage => {
  const parsed = parseJson(line);
  if (!parsed.ok || !isRecord(parsed.value)) return { kind: 'other' };
  const message = parsed.value;
  const id = message.id;
  const method = textAt(message, 'method');
  if (method === 'session/update')
    return { kind: 'update', events: updateEvents(at(message, 'params', 'update')) };
  if (method !== null && (typeof id === 'number' || typeof id === 'string')) {
    return { kind: 'request', id, method, params: message.params };
  }
  if (typeof id === 'number') {
    return {
      kind: 'response',
      id,
      result: message.result,
      error: message.error === undefined ? null : acpFailure(message.error),
    };
  }
  return { kind: 'other' };
};

const ALLOW_KINDS = ['allow_always', 'allow_once'];

export const permissionAnswer = (params: unknown): unknown => {
  const options = listAt(params, 'options');
  const allow = ALLOW_KINDS.map((kind) =>
    options.find((option) => textAt(option, 'kind') === kind),
  ).find((option) => option !== undefined);
  const optionId = textAt(allow, 'optionId');
  return optionId === null
    ? { outcome: { outcome: 'cancelled' } }
    : { outcome: { outcome: 'selected', optionId } };
};

type Pending = Map<number, (message: Extract<AcpMessage, { kind: 'response' }>) => void>;

const send = (child: ChildProcess | null, payload: unknown): void => {
  child?.stdin?.write(
    `${JSON.stringify({ jsonrpc: '2.0', ...(isRecord(payload) ? payload : {}) })}\n`,
  );
};

export const runAcp = async (
  input: TurnInput,
  command: string,
  args: readonly string[],
): Promise<Turn> => {
  const startedAt = performance.now();
  const tally = emptyTally();
  const pending: Pending = new Map();
  let child: ChildProcess | null = null;
  let nextId = 0;
  let finished = false;
  const call = (
    method: string,
    params: unknown,
  ): Promise<Extract<AcpMessage, { kind: 'response' }>> =>
    new Promise((resolve) => {
      nextId += 1;
      pending.set(nextId, resolve);
      send(child, { id: nextId, method, params });
    });
  const record = (event: DriverEvent): void => {
    absorb(tally, event);
    input.onEvent(event);
  };
  const onLine = (line: string): void => {
    const message = acpMessage(line);
    if (message.kind === 'update') message.events.forEach(record);
    if (message.kind === 'response') pending.get(message.id)?.(message);
    if (message.kind === 'request' && message.method === 'session/request_permission') {
      send(child, { id: message.id, result: permissionAnswer(message.params) });
    } else if (message.kind === 'request') {
      send(child, {
        id: message.id,
        error: { code: -32601, message: `freecode does not offer ${message.method}` },
      });
    }
  };
  const conversation = async (): Promise<void> => {
    const hello = await call('initialize', {
      protocolVersion: 1,
      clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false },
      clientInfo: { name: 'freecode', version: '0.1.0' },
    });
    if (hello.error !== null) return record({ kind: 'failure', failure: hello.error });
    const session = await call('session/new', { cwd: input.cwd, mcpServers: [] });
    const sessionId = textAt(session.result, 'sessionId');
    if (session.error !== null || sessionId === null) {
      return record({
        kind: 'failure',
        failure: session.error ?? acpFailure({ message: 'no session id' }),
      });
    }
    record({ kind: 'session', id: sessionId });
    const turn = await call('session/prompt', {
      sessionId,
      prompt: [{ type: 'text', text: input.prompt }],
    });
    if (turn.error !== null) return record({ kind: 'failure', failure: turn.error });
    tally.requests = Math.max(1, tally.tools + 1);
    finished = true;
    return undefined;
  };
  const end = await runProcess({
    command,
    args,
    cwd: input.cwd,
    timeoutMs: input.timeoutMs,
    signal: input.signal,
    onLine,
    onStart: (spawned) => {
      child = spawned;
      void conversation().then(() => killTree(spawned, 'SIGTERM'));
    },
  });
  const settled = finished ? { ...end, code: 0, timedOut: false } : end;
  const failure = tally.failure ?? endFailure(settled, tally);
  return { ...tally, failure, durationMs: performance.now() - startedAt };
};
