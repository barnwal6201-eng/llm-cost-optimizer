import type { Model } from "./types";

/**
 * Verified seed catalog of LLM API pricing across 6 providers.
 * All prices are in USD per 1M tokens for standard global endpoints.
 * See PRICING_SOURCES.md for verification notes, cache-write rates, and caveats.
 */
export const MODELS: readonly Model[] = [
  // OpenAI
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    displayName: "GPT-6.3 Astra",
    qualityTier: "frontier",
    price: {
      inputPerMTok: 8.0,
      outputPerMTok: 40.0,
      cachedInputPerMTok: 0.4,
      batchDiscount: 0.5,
      sourceUrl: "https://openai.com/api/pricing/",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    displayName: "GPT-6.2 Sol",
    qualityTier: "mid",
    price: {
      inputPerMTok: 2.0,
      outputPerMTok: 10.0,
      cachedInputPerMTok: 0.1,
      batchDiscount: 0.5,
      sourceUrl: "https://openai.com/api/pricing/",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "gpt-6.1-terra",
    provider: "openai",
    displayName: "GPT-6.1 Terra",
    qualityTier: "mid",
    price: {
      inputPerMTok: 1.0,
      outputPerMTok: 5.0,
      cachedInputPerMTok: 0.05,
      batchDiscount: 0.5,
      sourceUrl: "https://openai.com/api/pricing/",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    displayName: "GPT-6 Luna",
    qualityTier: "small",
    price: {
      inputPerMTok: 0.1,
      outputPerMTok: 0.5,
      cachedInputPerMTok: 0.01,
      batchDiscount: 0.5,
      sourceUrl: "https://openai.com/api/pricing/",
      checkedOn: "2026-12-18",
    },
  },

  // Anthropic
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    displayName: "Claude Fable 5.2",
    qualityTier: "frontier",
    price: {
      inputPerMTok: 8.0,
      outputPerMTok: 40.0,
      cachedInputPerMTok: 0.2,
      batchDiscount: 0.5,
      sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    displayName: "Claude Opus 5.5",
    qualityTier: "frontier",
    price: {
      inputPerMTok: 4.0,
      outputPerMTok: 20.0,
      cachedInputPerMTok: 0.2,
      batchDiscount: 0.5,
      sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    displayName: "Claude Sonnet 5.5",
    qualityTier: "mid",
    price: {
      inputPerMTok: 2.0,
      outputPerMTok: 10.0,
      cachedInputPerMTok: 0.1,
      batchDiscount: 0.5,
      sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    displayName: "Claude Haiku 5.5",
    qualityTier: "small",
    price: {
      // Base tier for prompts <= 100K tokens; > 100K tokens is $0.50 / $2.50.
      inputPerMTok: 0.1,
      outputPerMTok: 0.5,
      cachedInputPerMTok: 0.01,
      batchDiscount: 0.5,
      sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
      checkedOn: "2026-12-18",
    },
  },

  // Google (Gemini)
  {
    id: "gemini-4-carbon",
    provider: "google",
    displayName: "Gemini 4 Carbon",
    qualityTier: "frontier",
    price: {
      inputPerMTok: 4.0,
      outputPerMTok: 20.0,
      cachedInputPerMTok: 0.2,
      batchDiscount: 0.5,
      sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "gemini-4-neon",
    provider: "google",
    displayName: "Gemini 4 Neon",
    qualityTier: "mid",
    price: {
      inputPerMTok: 3.0,
      outputPerMTok: 15.0,
      cachedInputPerMTok: 0.15,
      batchDiscount: 0.5,
      sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "gemini-3.8-flash",
    provider: "google",
    displayName: "Gemini 3.8 Flash",
    qualityTier: "mid",
    price: {
      // Rate valid through 2026-12-31; scheduled to increase to $1.50 / $7.50 on 2027-01-01.
      inputPerMTok: 0.75,
      outputPerMTok: 3.75,
      cachedInputPerMTok: 0.075,
      batchDiscount: 0.5,
      sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    displayName: "Gemini 3.5 Flash-Lite",
    qualityTier: "small",
    price: {
      inputPerMTok: 0.3,
      outputPerMTok: 2.5,
      cachedInputPerMTok: 0.03,
      batchDiscount: 0.5,
      sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
      checkedOn: "2026-12-18",
    },
  },

  // Mistral
  {
    id: "mistral-large-latest",
    provider: "mistral",
    displayName: "Mistral Large 4",
    qualityTier: "frontier",
    price: {
      inputPerMTok: 0.7,
      outputPerMTok: 2.1,
      cachedInputPerMTok: 0.07,
      batchDiscount: 0.5,
      sourceUrl: "https://mistral.ai/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "mistral-5-flash",
    provider: "mistral",
    displayName: "Mistral 5 Flash",
    qualityTier: "mid",
    price: {
      inputPerMTok: 0.21,
      outputPerMTok: 0.6,
      cachedInputPerMTok: 0.025,
      batchDiscount: 0.5,
      sourceUrl: "https://mistral.ai/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "mistral-small-latest",
    provider: "mistral",
    displayName: "Mistral Small 4",
    qualityTier: "mid",
    price: {
      inputPerMTok: 0.15,
      outputPerMTok: 0.6,
      cachedInputPerMTok: null,
      batchDiscount: 0.5,
      sourceUrl: "https://mistral.ai/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "mistral-5-nano",
    provider: "mistral",
    displayName: "Mistral 5 Nano",
    qualityTier: "small",
    price: {
      inputPerMTok: 0.105,
      outputPerMTok: 0.3,
      cachedInputPerMTok: 0.0125,
      batchDiscount: 0.5,
      sourceUrl: "https://mistral.ai/pricing",
      checkedOn: "2026-12-18",
    },
  },

  // DeepSeek (Peak standard rates; Off-Peak is 50% time-of-day discount, not Batch API)
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    displayName: "DeepSeek V4 Pro",
    qualityTier: "frontier",
    price: {
      inputPerMTok: 1.32,
      outputPerMTok: 3.96,
      cachedInputPerMTok: 0.044,
      batchDiscount: null,
      sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    displayName: "DeepSeek V4.1 Flash",
    qualityTier: "small",
    price: {
      inputPerMTok: 0.3,
      outputPerMTok: 1.2,
      cachedInputPerMTok: 0.006,
      batchDiscount: null,
      sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
      checkedOn: "2026-12-18",
    },
  },

  // Open-weight hosted (Together AI)
  {
    id: "Qwen/Qwen4-Max",
    provider: "open-weight-hosted",
    displayName: "Qwen4 Max (Together AI)",
    qualityTier: "frontier",
    price: {
      inputPerMTok: 1.425,
      outputPerMTok: 4.275,
      cachedInputPerMTok: 0.07125,
      batchDiscount: null,
      sourceUrl: "https://www.together.ai/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "deepseek-ai/DeepSeek-V4.1-Flash",
    provider: "open-weight-hosted",
    displayName: "DeepSeek V4.1 Flash (Together AI)",
    qualityTier: "mid",
    price: {
      inputPerMTok: 0.3,
      outputPerMTok: 1.2,
      cachedInputPerMTok: 0.006,
      batchDiscount: null,
      sourceUrl: "https://www.together.ai/pricing",
      checkedOn: "2026-12-18",
    },
  },
  {
    id: "Qwen/Qwen3.5-9B",
    provider: "open-weight-hosted",
    displayName: "Qwen3.5 9B (Together AI)",
    qualityTier: "small",
    price: {
      inputPerMTok: 0.17,
      outputPerMTok: 0.25,
      cachedInputPerMTok: null,
      batchDiscount: null,
      sourceUrl: "https://www.together.ai/pricing",
      checkedOn: "2026-12-18",
    },
  },
];

export function getModelById(id: string): Model | undefined {
  return MODELS.find((model) => model.id === id);
}
