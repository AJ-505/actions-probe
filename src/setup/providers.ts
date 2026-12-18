export type Provider = {
  readonly id: string;
  readonly integration: string;
  readonly label: string;
  readonly keyPage: string;
  readonly steps: readonly string[];
  readonly keyPattern: RegExp;
  readonly check: (key: string) => { readonly url: string; readonly init: RequestInit };
  readonly refused: readonly number[];
};

export const PROVIDERS: readonly Provider[] = [
  {
    id: 'nim',
    integration: 'nvidia',
    label: 'NVIDIA NIM',
    keyPage: 'https://build.nvidia.com/settings/api-keys',
    steps: [
      'Sign in to build.nvidia.com (a free NVIDIA account is enough).',
      'Press "Generate API Key", give it any name, and press "Generate Key".',
      'Copy the key. It starts with nvapi-.',
    ],
    keyPattern: /^nvapi-[\w-]{20,}$/u,
    check: (key) => ({
      url: 'https://integrate.api.nvidia.com/v1/chat/completions',
      init: {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'moonshotai/kimi-k3.1-pro',
          messages: [{ role: 'user', content: 'hi' }],
          max_tokens: 1,
        }),
      },
    }),
    refused: [401, 403],
  },
  {
    id: 'openrouter',
    integration: 'openrouter',
    label: 'OpenRouter',
    keyPage: 'https://openrouter.ai/settings/keys',
    steps: [
      'Sign in to openrouter.ai.',
      'Press "Create API Key", give it any name, and leave the credit limit empty.',
      'Copy the key. It starts with sk-or-.',
    ],
    keyPattern: /^sk-or-[\w-]{20,}$/u,
    check: (key) => ({
      url: 'https://openrouter.ai/api/v1/key',
      init: { headers: { authorization: `Bearer ${key}` } },
    }),
    refused: [401, 403],
  },
  {
    id: 'gemini',
    integration: 'google',
    label: 'Gemini API',
    keyPage: 'https://aistudio.google.com/apikey',
    steps: [
      'Sign in to Google AI Studio with a Google account.',
      'Press "Create API key" and pick or create a project.',
      'Copy the key. It starts with AIza.',
    ],
    keyPattern: /^AIza[\w-]{30,}$/u,
    check: (key) => ({
      url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
      init: { headers: { 'x-goog-api-key': key } },
    }),
    refused: [400, 401, 403],
  },
  {
    id: 'groq',
    integration: 'groq',
    label: 'Groq',
    keyPage: 'https://console.groq.com/keys',
    steps: [
      'Sign in to console.groq.com (the free plan needs no card).',
      'Press "Create API Key", give it any name, and copy it.',
      'Copy the key. It starts with gsk_.',
    ],
    keyPattern: /^gsk_[\w-]{20,}$/u,
    check: (key) => ({
      url: 'https://api.groq.com/openai/v1/models',
      init: { headers: { authorization: `Bearer ${key}` } },
    }),
    refused: [401, 403],
  },
  {
    id: 'zai',
    integration: 'zai',
    label: 'Z.ai Global',
    keyPage: 'https://z.ai/manage-apikey/apikey-list',
    steps: [
      'Sign in to z.ai and open the standard API key page. Do not use a Coding Plan key.',
      'Create a standard API key and copy it.',
    ],
    keyPattern: /^[A-Za-z0-9._-]{20,}$/u,
    check: (key) => ({
      url: 'https://api.z.ai/api/paas/v4/chat/completions',
      init: {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'glm-4.7-flash',
          messages: [{ role: 'user', content: 'hi' }],
          max_tokens: 1,
        }),
      },
    }),
    refused: [401, 403],
  },
];

export const providerById = (id: string): Provider | null =>
  PROVIDERS.find((provider) => provider.id === id) ?? null;

export type KeyCheck =
  { readonly ok: true; readonly note: string } | { readonly ok: false; readonly why: string };

export const checkKey = async (provider: Provider, key: string): Promise<KeyCheck> => {
  if (!provider.keyPattern.test(key))
    return { ok: false, why: `this does not look like a ${provider.label} key` };
  const { url, init } = provider.check(key);
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) }).then(
    (answered) => answered,
    () => null,
  );
  if (response === null)
    return { ok: false, why: `could not reach ${new URL(url).host}. Check the network.` };
  if (provider.refused.includes(response.status))
    return { ok: false, why: `${provider.label} refused the key (${response.status})` };
  if (response.ok) return { ok: true, note: 'the key works' };
  return {
    ok: true,
    note: `the key is accepted, and ${provider.label} answered ${response.status} (busy or limited now)`,
  };
};
