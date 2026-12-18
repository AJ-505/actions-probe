export const FAILURE_SHAPES = [
  'spent',
  'rate',
  'capacity',
  'auth',
  'crash',
  'timeout',
  'empty',
  'stopped',
] as const;

export type FailureShape = (typeof FAILURE_SHAPES)[number];

export type Failure = {
  readonly shape: FailureShape;
  readonly message: string;
  readonly status: number | null;
  readonly retryAfterMs: number | null;
};

export type RawError = {
  readonly type: string;
  readonly message: string;
  readonly status: number | null;
  readonly retryAfterMs: number | null;
};

const SPENT =
  /free usage limit|freeusagelimit|free-limit|insufficient.?balance|insufficient_quota|quota|resource_exhausted|per.?day|daily limit|usage limit|quota limit|credits/iu;
const AUTH =
  /unauthori[sz]ed|forbidden|invalid.{0,12}(api.?)?key|auth|login|not logged in|sign in|go-access|permission denied/iu;
const CAPACITY =
  /overload|capacity|unavailable|try again later|timeout|timed out|bad gateway|internal server error/iu;
const RATE = /rate.?limit|too many requests|slow down|rpm|tpm/iu;

const PATTERNS: readonly (readonly [FailureShape, RegExp])[] = [
  ['spent', SPENT],
  ['auth', AUTH],
  ['capacity', CAPACITY],
  ['rate', RATE],
];

const byStatus = (status: number): FailureShape | null => {
  if (status === 401 || status === 403) return 'auth';
  if (status === 402) return 'spent';
  if (status === 429) return 'rate';
  if (status >= 500) return 'capacity';
  return null;
};

const byText = (text: string): FailureShape | null =>
  PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? null;

export const classify = (raw: RawError): Failure => {
  const text = `${raw.type} ${raw.message}`;
  if (raw.status === 429 && SPENT.test(text) && !RATE.test(text)) {
    return {
      shape: 'spent',
      message: raw.message.slice(0, 500),
      status: raw.status,
      retryAfterMs: raw.retryAfterMs,
    };
  }
  const fromStatus = raw.status === null ? null : byStatus(raw.status);
  const fromText = byText(text);
  const shape = fromStatus ?? fromText ?? 'crash';
  return {
    shape,
    message: raw.message.slice(0, 500),
    status: raw.status,
    retryAfterMs: raw.retryAfterMs,
  };
};

export const crash = (message: string): Failure => ({
  shape: 'crash',
  message: message.slice(0, 500),
  status: null,
  retryAfterMs: null,
});
