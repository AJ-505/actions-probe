import { at, numberAt, textAt } from '../core/pick.ts';
import { parseJson } from '../core/schema.ts';
import { classify } from './failure.ts';
import { runProcess } from './process.ts';
import { absorb, emptyTally, type DriverEvent, type Turn, type TurnInput } from './types.ts';
import { endFailure } from './end.ts';

const toolDetail = (state: unknown): string =>
  textAt(state, 'input', 'command') ??
  textAt(state, 'input', 'filePath') ??
  textAt(state, 'input', 'path') ??
  textAt(state, 'input', 'pattern') ??
  textAt(state, 'title') ??
  '';

const errorEvent = (event: unknown): DriverEvent => ({
  kind: 'failure',
  failure: classify({
    type: textAt(event, 'error', 'type') ?? textAt(event, 'error', 'name') ?? 'error',
    message:
      textAt(event, 'error', 'message') ??
      textAt(event, 'error', 'data', 'message') ??
      'unknown error',
    status: numberAt(event, 'error', 'status') ?? numberAt(event, 'error', 'data', 'statusCode'),
    retryAfterMs: numberAt(event, 'error', 'retryAfterMs'),
  }),
});

const partEvent = (type: string, part: unknown, event: unknown): DriverEvent | null => {
  switch (type) {
    case 'text':
      return { kind: 'text', text: `${textAt(part, 'text') ?? ''}\n` };
    case 'reasoning':
      return { kind: 'thought', text: textAt(part, 'text') ?? '' };
    case 'tool_use':
      return {
        kind: 'tool',
        id: textAt(part, 'id') ?? textAt(part, 'callID') ?? '',
        name: textAt(part, 'tool') ?? 'tool',
        status: textAt(part, 'state', 'status') ?? 'completed',
        detail: toolDetail(at(part, 'state')),
      };
    case 'step_finish':
      return {
        kind: 'step',
        usage: {
          input: numberAt(part, 'tokens', 'input') ?? 0,
          output:
            (numberAt(part, 'tokens', 'output') ?? 0) +
            (numberAt(part, 'tokens', 'reasoning') ?? 0),
          cached: numberAt(part, 'tokens', 'cache', 'read') ?? 0,
        },
      };
    case 'error':
      return errorEvent(event);
    default:
      return null;
  }
};

export const opencodeEvents = (line: string, knownSession: string | null): DriverEvent[] => {
  const parsed = parseJson(line);
  if (!parsed.ok) return [];
  const event = parsed.value;
  const type = textAt(event, 'type') ?? '';
  const session = textAt(event, 'sessionID');
  const found = partEvent(type, at(event, 'part'), event);
  const sessionEvent: DriverEvent[] =
    session !== null && session !== knownSession ? [{ kind: 'session', id: session }] : [];
  return found === null ? sessionEvent : [...sessionEvent, found];
};

export const opencodeArgs = (model: string, prompt: string): string[] => [
  'run',
  '--format',
  'json',
  '--auto',
  '--standalone',
  '--thinking',
  '--model',
  model,
  '--title',
  `freecode: ${prompt.split('\n')[0]?.slice(0, 60) ?? 'task'}`,
  '--',
  prompt,
];

const READINESS_ERROR = /standalone server exited before reporting readiness/iu;

const pause = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export const runOpencode = async (input: TurnInput, model: string): Promise<Turn> => {
  const started = performance.now();
  const attempt = async () => {
    const tally = emptyTally();
    const end = await runProcess({
      command: 'opencode',
      args: opencodeArgs(model, input.prompt),
      cwd: input.cwd,
      timeoutMs: input.timeoutMs,
      signal: input.signal,
      onLine: (line) => {
        for (const event of opencodeEvents(line, tally.session)) {
          absorb(tally, event);
          input.onEvent(event);
        }
      },
    });
    const failure = tally.failure ?? endFailure(end, tally);
    return { tally, failure };
  };
  let result = await attempt();
  if (
    result.failure !== null &&
    result.failure.shape === 'crash' &&
    result.tally.session === null &&
    result.tally.tools === 0 &&
    result.tally.requests === 0 &&
    result.tally.text === '' &&
    READINESS_ERROR.test(result.failure.message)
  ) {
    await pause(750);
    result = await attempt();
  }
  return { ...result.tally, failure: result.failure, durationMs: performance.now() - started };
};
