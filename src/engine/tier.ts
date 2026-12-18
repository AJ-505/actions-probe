import type { ModelTier } from '../catalog/models.ts';

export const TIER_ORDER: readonly ModelTier[] = ['S', 'A', 'low'];

export const TIER_BONUS: Readonly<Record<ModelTier, number>> = {
  S: 100,
  A: 50,
  low: 0,
};

export const TIER_TITLES: Readonly<Record<ModelTier, string>> = {
  S: 'S tier · top · Claude Sonnet 5.5, GLM 5.4, Kimi K3.1 Pro, DeepSeek V4.1 Flash',
  A: 'A tier · strong · Grok 4.7, Gemini 3.8 Flash, Qwen 3.8',
  low: 'low tier · last resort · Gemini 4 Hydrogen and everything else',
};

export const TIER_NOTE =
  'User order: Sonnet 5.5 > GLM 5.4 > Grok 4.7 > Gemini 3.8 Flash > Qwen 3.8 > Gemini 4 Hydrogen (last resort).';
