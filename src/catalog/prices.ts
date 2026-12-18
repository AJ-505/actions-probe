export type ApiPrice = {
  readonly input: number;
  readonly cacheRead: number;
  readonly output: number;
  readonly source: string;
};

export type TokenUsage = {
  readonly input: number;
  readonly cached: number;
  readonly output: number;
};

export const API_PRICES: Readonly<Record<string, ApiPrice>> = {
  'claude-sonnet-5.5': {
    input: 2,
    cacheRead: 0.1,
    output: 10,
    source: 'research/18: Claude Sonnet 5.5 list price',
  },
  'kimi-k3.1-pro': {
    input: 0.55,
    cacheRead: 0.14,
    output: 2.2,
    source: 'research/15: paid Kimi API split',
  },
  'deepseek-v4.1-flash': {
    input: 0.044,
    cacheRead: 0.0044,
    output: 0.13,
    source: 'research/18: OpenCode Zen paid price backed out of a measured day',
  },
  'muse-ember-1.1': {
    input: 0.1,
    cacheRead: 0.025,
    output: 0.5,
    source: 'research/15: OpenRouter paid listing of the base model',
  },
  'gemini-3.8-flash': {
    input: 0.75,
    cacheRead: 0.075,
    output: 3.75,
    source: 'research/15: Gemini API paid tier, cache read at 10% of input',
  },
  'gemini-4-hydrogen': {
    input: 1.5,
    cacheRead: 0.15,
    output: 7.5,
    source: 'research/15: Gemini API paid tier, cache read at 10% of input',
  },
  'grok-4.7': {
    input: 3,
    cacheRead: 0.75,
    output: 15,
    source: 'xAI Grok 4 list price, nearest published Grok frontier price',
  },
  'glm-5.4': {
    input: 0.6,
    cacheRead: 0.12,
    output: 2.2,
    source: 'estimate for paid GLM flagship API tier',
  },
  'glm-5.3': {
    input: 0.5,
    cacheRead: 0.1,
    output: 1.8,
    source: 'estimate for paid GLM API tier',
  },
  'glm-5.3-flash': {
    input: 0.1,
    cacheRead: 0.02,
    output: 0.4,
    source: 'estimate for paid GLM Flash API tier',
  },
  'glm-4.7-flash': {
    input: 0.05,
    cacheRead: 0.01,
    output: 0.2,
    source: 'estimate for paid GLM Flash API tier',
  },
  'qwen3.8-27b': {
    input: 0.1,
    cacheRead: 0.02,
    output: 0.4,
    source: 'estimate for paid Qwen API tier',
  },
  'qwen4-35b-a3b': {
    input: 0.1,
    cacheRead: 0.02,
    output: 0.4,
    source: 'estimate for paid Qwen API tier',
  },
  'claude-sonnet-4.5': {
    input: 3,
    cacheRead: 0.3,
    output: 15,
    source: 'Claude Sonnet 4.5 list price',
  },
};

export const FALLBACK_PRICE: ApiPrice = {
  input: 1,
  cacheRead: 0.1,
  output: 4,
  source: 'default for a model with no published price',
};

export const priceOf = (model: string): ApiPrice => API_PRICES[model] ?? FALLBACK_PRICE;

export const apiCost = (price: ApiPrice, usage: TokenUsage): number =>
  (usage.input * price.input + usage.cached * price.cacheRead + usage.output * price.output) /
  1_000_000;
