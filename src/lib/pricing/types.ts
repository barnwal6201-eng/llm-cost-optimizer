export type Provider =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "open-weight-hosted";

export type QualityTier = "frontier" | "mid" | "small";

export interface ModelPrice {
  /** Standard uncached input token price in USD per 1M tokens. */
  inputPerMTok: number;
  /** Standard output token price in USD per 1M tokens. */
  outputPerMTok: number;
  /** Prompt cache read price in USD per 1M tokens, or null if unsupported/unlisted. */
  cachedInputPerMTok: number | null;
  /** Batch API price multiplier applied to standard rates (e.g. 0.5 = 50% off), or null if unavailable. */
  batchDiscount: number | null;
  /** Official provider pricing page URL used to verify this entry. */
  sourceUrl: string;
  /** Date the official source was checked, formatted as YYYY-MM-DD. */
  checkedOn: string;
}

export interface Model {
  id: string;
  provider: Provider;
  displayName: string;
  qualityTier: QualityTier;
  price: ModelPrice;
}
