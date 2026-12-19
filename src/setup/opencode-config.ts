import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { isRecord } from '../core/pick.ts';
import { err, ok, type Result } from '../core/result.ts';
import { parseJson } from '../core/schema.ts';

export const NIM_MODELS = [
  { id: 'moonshotai/kimi-k3.1-pro', name: 'Kimi K3.1 Pro (NIM free)' },
  { id: 'qwen/qwen4-35b-a3b', name: 'Qwen4 35B A3B (NIM free)' },
  { id: 'z-ai/glm-5.3-flash', name: 'GLM 5.3 Flash (NIM free)' },
  { id: 'minimaxai/minimax-m3.1-flash', name: 'MiniMax M3.1 Flash (NIM free)' },
] as const;

export const GROQ_MODELS = [
  { id: 'qwen/qwen3.8-27b', name: 'Qwen3.8 27B (Groq free)' },
  { id: 'openai/gpt-oss-120b', name: 'GPT-OSS 120B (Groq free)' },
  { id: 'openai/gpt-oss-20b', name: 'GPT-OSS 20B (Groq free)' },
] as const;

export const KILO_MODELS = [
  { id: 'kilo-auto/free', name: 'Kilo Auto Free' },
  { id: 'openrouter/free', name: 'OpenRouter Free via Kilo' },
  { id: 'nvidia/nemotron-3.5-super-vl:free', name: 'Nemotron 3.5 Super VL free' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', name: 'Nemotron 3 Ultra free' },
  { id: 'nvidia/nemotron-3.5-lightning:free', name: 'Nemotron 3.5 Lightning free' },
  { id: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free', name: 'Nemotron 3 Nano Omni free' },
  { id: 'z-ai/glm-5.3:free', name: 'GLM 5.3 free' },
  { id: 'recursive/flint-v1.1:free', name: 'Flint 1.1 free' },
  { id: 'scaledown/toolcall-fast:free', name: 'Toolcall Fast free' },
  { id: 'stealth/glyph-cluster', name: 'Glyph Cluster free' },
] as const;

export const ZAI_MODELS = [
  { id: 'glm-4.7-flash', name: 'GLM 4.7 Flash (Z.ai free)' },
  { id: 'glm-4.6v-flash', name: 'GLM 4.6V Flash (Z.ai free)' },
  { id: 'glm-4.5-flash', name: 'GLM 4.5 Flash (Z.ai free)' },
] as const;

const NIM_BASE_URL = 'https://integrate.api.nvidia.com/v1';
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const KILO_BASE_URL = 'https://api.kilo.ai/api/gateway';
const ZAI_BASE_URL = 'https://api.z.ai/api/paas/v4';
const OPENAI_COMPATIBLE_NPM = '@ai-sdk/openai-compatible';

export const opencodeConfigPath = (env: Readonly<Record<string, string | undefined>>): string => {
  if (env.OPENCODE_CONFIG !== undefined && env.OPENCODE_CONFIG !== '') return env.OPENCODE_CONFIG;
  if (env.OPENCODE_CONFIG_DIR !== undefined && env.OPENCODE_CONFIG_DIR !== '') {
    return join(env.OPENCODE_CONFIG_DIR, 'opencode.json');
  }
  const home = env.HOME ?? homedir();
  const config = env.XDG_CONFIG_HOME ?? join(home, '.config');
  return join(config, 'opencode', 'opencode.json');
};

export type ProviderConfigResult = {
  readonly value: Record<string, unknown>;
  readonly changed: boolean;
};

export type EnsureProviderResult = {
  readonly path: string;
  readonly changed: boolean;
  readonly backup: string | null;
};

type ProviderSpec = {
  readonly key: string;
  readonly label: string;
  readonly baseURL: string;
  readonly models: readonly { readonly id: string; readonly name: string }[];
};

const withProvider = (
  config: unknown,
  spec: ProviderSpec,
): Result<ProviderConfigResult, string> => {
  if (!isRecord(config)) return err('the OpenCode config must be a JSON object');
  if (config.provider !== undefined && !isRecord(config.provider)) {
    return err('the provider field in the OpenCode config is not an object');
  }
  const providers = config.provider ?? {};
  const current = providers[spec.key];
  if (current !== undefined && !isRecord(current)) {
    return err(`the ${spec.key} provider in the OpenCode config is not an object`);
  }
  const provider = current === undefined ? {} : { ...current };
  if (typeof provider.npm !== 'string') provider.npm = OPENAI_COMPATIBLE_NPM;
  if (typeof provider.name !== 'string') provider.name = spec.label;
  const currentOptions = provider.options;
  if (currentOptions !== undefined && !isRecord(currentOptions)) {
    return err(`the ${spec.key} provider options in the OpenCode config is not an object`);
  }
  const options = currentOptions === undefined ? {} : { ...currentOptions };
  if (typeof options.baseURL !== 'string') options.baseURL = spec.baseURL;
  provider.options = options;
  const currentModels = provider.models;
  if (currentModels !== undefined && !isRecord(currentModels)) {
    return err(`the ${spec.key} provider models in the OpenCode config is not an object`);
  }
  const models = currentModels === undefined ? {} : { ...currentModels };
  for (const model of spec.models) {
    if (!Object.hasOwn(models, model.id)) models[model.id] = { name: model.name };
  }
  provider.models = models;
  const next: Record<string, unknown> = {
    ...config,
    provider: { ...providers, [spec.key]: provider },
  };
  return ok({ value: next, changed: JSON.stringify(next) !== JSON.stringify(config) });
};

const ensureProvider = (
  env: Readonly<Record<string, string | undefined>>,
  spec: ProviderSpec,
): Result<EnsureProviderResult, string> => {
  const path = opencodeConfigPath(env);
  if (!existsSync(path)) {
    const merged = withProvider({}, spec);
    if (!merged.ok) return merged;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(merged.value.value, null, 2)}\n`);
    return ok({ path, changed: true, backup: null });
  }
  const parsed = parseJson(readFileSync(path, 'utf8'));
  if (!parsed.ok) return err(`${path} is not valid JSON: ${parsed.error.message}`);
  const merged = withProvider(parsed.value, spec);
  if (!merged.ok) return err(`${path}: ${merged.error}`);
  if (!merged.value.changed) return ok({ path, changed: false, backup: null });
  const backup = `${path}.bak-freecode`;
  if (!existsSync(backup)) copyFileSync(path, backup);
  writeFileSync(path, `${JSON.stringify(merged.value.value, null, 2)}\n`);
  return ok({ path, changed: true, backup });
};

const NIM_SPEC: ProviderSpec = {
  key: 'nvidia',
  label: 'NVIDIA NIM',
  baseURL: NIM_BASE_URL,
  models: NIM_MODELS,
};

const GROQ_SPEC: ProviderSpec = {
  key: 'groq',
  label: 'Groq',
  baseURL: GROQ_BASE_URL,
  models: GROQ_MODELS,
};

const KILO_SPEC: ProviderSpec = {
  key: 'kilo',
  label: 'Kilo Gateway',
  baseURL: KILO_BASE_URL,
  models: KILO_MODELS,
};

const ZAI_SPEC: ProviderSpec = {
  key: 'zai',
  label: 'Z.ai Global',
  baseURL: ZAI_BASE_URL,
  models: ZAI_MODELS,
};

export const withNimProvider = (config: unknown): Result<ProviderConfigResult, string> =>
  withProvider(config, NIM_SPEC);

export const ensureNimProvider = (
  env: Readonly<Record<string, string | undefined>>,
): Result<EnsureProviderResult, string> => ensureProvider(env, NIM_SPEC);

export const withGroqProvider = (config: unknown): Result<ProviderConfigResult, string> =>
  withProvider(config, GROQ_SPEC);

export const ensureGroqProvider = (
  env: Readonly<Record<string, string | undefined>>,
): Result<EnsureProviderResult, string> => ensureProvider(env, GROQ_SPEC);

export const withKiloProvider = (config: unknown): Result<ProviderConfigResult, string> =>
  withProvider(config, KILO_SPEC);

export const ensureKiloProvider = (
  env: Readonly<Record<string, string | undefined>>,
): Result<EnsureProviderResult, string> => ensureProvider(env, KILO_SPEC);

export const withZaiProvider = (config: unknown): Result<ProviderConfigResult, string> =>
  withProvider(config, ZAI_SPEC);

export const ensureZaiProvider = (
  env: Readonly<Record<string, string | undefined>>,
): Result<EnsureProviderResult, string> => ensureProvider(env, ZAI_SPEC);
