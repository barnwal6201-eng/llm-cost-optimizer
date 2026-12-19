import { describe, expect, it } from "vitest";
import {
  classifySavingsOutcome,
  summariseWorkloadResults,
  topModelOptions,
} from "../src/lib/cost/results";
import type { WorkloadLine } from "../src/lib/cost/types";

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 1_000_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 200,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.5,
    batchableShare: 0.4,
    ...overrides,
  };
}

describe("results rules and aggregation", () => {
  it("shows the honest-savings message (not the Meterline CTA) when monthly savings are under $50", () => {
    const outcome = classifySavingsOutcome(42.5);
    expect(outcome.kind).toBe("honest_small_or_efficient");
    expect(outcome.title.toLowerCase()).toContain("honest");

    const smallSummary = summariseWorkloadResults([
      makeLine({
        modelId: "gpt-6-luna",
        requestsPerMonth: 50_000,
        avgInputTokens: 200,
        avgOutputTokens: 50,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
      }),
    ]);

    expect(smallSummary.monthlySavings).toBeLessThan(50);
    expect(smallSummary.outcome.kind).toBe("honest_small_or_efficient");
  });

  it("shows the Meterline CTA when monthly savings exceed $1,000 ($12,000/year)", () => {
    const outcome = classifySavingsOutcome(1_050);
    expect(outcome.kind).toBe("meterline_cta");
    expect(outcome.title).toBe("Capture more with Meterline");

    const highSpendSummary = summariseWorkloadResults([
      makeLine({
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 500_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 300,
        taskType: "code_generation",
        qualityRequirement: "good_enough",
      }),
    ]);

    expect(highSpendSummary.monthlySavings).toBeGreaterThan(1_000);
    expect(highSpendSummary.annualSavings).toBeCloseTo(
      highSpendSummary.monthlySavings * 12,
      10,
    );
    expect(highSpendSummary.outcome.kind).toBe("meterline_cta");
    expect(highSpendSummary.outcome.title).toBe("Capture more with Meterline");
  });

  it("returns up to 3 eligible model options with deterministic trade-off text", () => {
    const frontierOnlyLine = makeLine({
      taskType: "classification_extraction",
      qualityRequirement: "must_stay_frontier",
    });

    const options = topModelOptions(frontierOnlyLine);
    expect(options).toHaveLength(3);
    for (const option of options) {
      expect(option.qualityTier).toBe("frontier");
      expect(option.tradeOff.length).toBeGreaterThan(0);
    }
  });
});
