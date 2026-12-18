import { describe, expect, it } from "vitest";
import { MODELS } from "../src/lib/pricing/models";
import type { Provider } from "../src/lib/pricing/types";

describe("pricing seed models", () => {
  it("covers all 6 required providers", () => {
    const providers = new Set<Provider>(MODELS.map((model) => model.provider));
    expect(providers).toEqual(
      new Set<Provider>([
        "openai",
        "anthropic",
        "google",
        "mistral",
        "deepseek",
        "open-weight-hosted",
      ]),
    );
  });

  it("has unique model IDs", () => {
    const ids = MODELS.map((model) => model.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has non-negative prices, valid discounts, valid dates, and https sourceUrls", () => {
    const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

    for (const model of MODELS) {
      const { price } = model;

      expect(price.inputPerMTok).toBeGreaterThanOrEqual(0);
      expect(price.outputPerMTok).toBeGreaterThanOrEqual(0);

      if (price.cachedInputPerMTok !== null) {
        expect(price.cachedInputPerMTok).toBeGreaterThanOrEqual(0);
        expect(price.cachedInputPerMTok).toBeLessThanOrEqual(price.inputPerMTok);
      }

      if (price.batchDiscount !== null) {
        expect(price.batchDiscount).toBeGreaterThan(0);
        expect(price.batchDiscount).toBeLessThanOrEqual(1);
      }

      expect(price.checkedOn).toMatch(isoDatePattern);

      const url = new URL(price.sourceUrl);
      expect(url.protocol).toBe("https:");
    }
  });
});
