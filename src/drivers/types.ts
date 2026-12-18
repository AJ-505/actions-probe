import type { Lane } from '../catalog/lanes.ts';
import type { Failure } from './failure.ts';

export type Usage = {
  readonly input: number;
  readonly output: number;
  readonly cached: number;
};

export type DriverEvent =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'thought'; readonly text: string }
  | {
      readonly kind: 'tool';
      readonly id: string;
      readonly name: string;
      readonly status: string;
      readonly detail: string;
    }
  | { readonly kind: 'step'; readonly usage: Usage }
  | { readonly kind: 'session'; readonly id: string }
  | { readonly kind: 'failure'; readonly failure: Failure };

export type TurnInput = {
  readonly lane: Lane;
  readonly prompt: string;
  readonly cwd: string;
  readonly timeoutMs: number;
  readonly signal: AbortSignal;
  readonly onEvent: (event: DriverEvent) => void;
};

export type Turn = {
  readonly text: string;
  readonly tools: number;
  readonly requests: number;
  readonly usage: Usage;
  readonly failure: Failure | null;
  readonly session: string | null;
  readonly durationMs: number;
};

export type Tally = {
  text: string;
  tools: number;
  requests: number;
  usage: Usage;
  failure: Failure | null;
  session: string | null;
};

export const emptyTally = (): Tally => ({
  text: '',
  tools: 0,
  requests: 0,
  usage: { input: 0, output: 0, cached: 0 },
  failure: null,
  session: null,
});

export const absorb = (tally: Tally, event: DriverEvent): void => {
  switch (event.kind) {
    case 'text':
      tally.text += event.text;
      return;
    case 'tool':
      if (event.status === 'completed' || event.status === 'failed') tally.tools += 1;
      return;
    case 'step':
      tally.requests += 1;
      tally.usage = {
        input: tally.usage.input + event.usage.input,
        output: tally.usage.output + event.usage.output,
        cached: tally.usage.cached + event.usage.cached,
      };
      return;
    case 'session':
      tally.session = event.id;
      return;
    case 'failure':
      tally.failure = tally.failure ?? event.failure;
      return;
    case 'thought':
      return;
  }
};
