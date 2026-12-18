import { numberAt, textAt } from '../core/pick.ts';
import { parseJson } from '../core/schema.ts';
import { endFailure } from './end.ts';
import { classify } from './failure.ts';
import { runProcess } from './process.ts';
import { absorb, emptyTally, type DriverEvent, type Turn, type TurnInput } from './types.ts';

export const agyArgs = (model: string, prompt: string): string[] => [
  '--dangerously-skip-permissions',
  '--output-format',
  'json',
  '--model',
  model,
  `--print=${prompt}`,
];

export const agyResult = (line: string): DriverEvent[] => {
  const parsed = parseJson(line);
  if (!parsed.ok) return [];
  const value = parsed.value;
  const status = textAt(value, 'status');
  if (status === null) return [];
  if (status !== 'SUCCESS') {
    const message = textAt(value, 'error') ?? textAt(value, 'message') ?? `agy status ${status}`;
    return [
      {
        kind: 'failure',
        failure: classify({ type: 'agy', message, status: null, retryAfterMs: null }),
      },
    ];
  }
  const events: DriverEvent[] = [];
  const session = textAt(value, 'conversation_id');
  if (session !== null) events.push({ kind: 'session', id: session });
  const response = textAt(value, 'response');
  if (response !== null) events.push({ kind: 'text', text: response });
  events.push({
    kind: 'step',
    usage: {
      input: numberAt(value, 'usage', 'input_tokens') ?? 0,
      output:
        (numberAt(value, 'usage', 'output_tokens') ?? 0) +
        (numberAt(value, 'usage', 'thinking_tokens') ?? 0),
      cached: numberAt(value, 'usage', 'cache_read_tokens') ?? 0,
    },
  });
  return events;
};

export const runAgy = async (input: TurnInput, model: string): Promise<Turn> => {
  const started = performance.now();
  const tally = emptyTally();
  const consume = (line: string): void => {
    for (const event of agyResult(line)) {
      absorb(tally, event);
      input.onEvent(event);
    }
  };
  const end = await runProcess({
    command: 'agy',
    args: agyArgs(model, input.prompt),
    cwd: input.cwd,
    timeoutMs: input.timeoutMs,
    signal: input.signal,
    onLine: consume,
  });
  const failure = tally.failure ?? endFailure(end, tally);
  return { ...tally, failure, durationMs: performance.now() - started };
};
