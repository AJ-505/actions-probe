import { classify, crash, type Failure } from './failure.ts';
import type { ProcessEnd } from './process.ts';

export type Produced = {
  readonly text: string;
  readonly tools: number;
};

export const endFailure = (end: ProcessEnd, produced: Produced): Failure | null => {
  if (end.spawnError !== null) return crash(`cannot start the agent: ${end.spawnError}`);
  if (end.aborted)
    return { shape: 'stopped', message: 'stopped by the user', status: null, retryAfterMs: null };
  if (end.timedOut)
    return {
      shape: 'timeout',
      message: 'the turn ran past its time limit',
      status: null,
      retryAfterMs: null,
    };
  if (end.code !== 0) {
    return classify({
      type: 'exit',
      message: end.stderrTail.trim() || `exit code ${end.code}`,
      status: null,
      retryAfterMs: null,
    });
  }
  if (produced.text.trim() === '' && produced.tools === 0) {
    return {
      shape: 'empty',
      message: end.stderrTail.trim().slice(-300) || 'the agent ended the turn with no output',
      status: null,
      retryAfterMs: null,
    };
  }
  return null;
};
