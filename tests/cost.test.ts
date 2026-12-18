import { describe, expect, it } from "vitest";
import {
  ASSUMED_COMMITTED_CAPACITY_DISCOUNT,
  DEFAULT_ROUTING_EASY_SHARE,
  batchSavings,
  committedCapacitySavings,
  currentMonthlyCost,
  downgradeOption,
  formatWholeDollars,
  promptCachingSavings,
  routingSavings,
} from "../src/lib/cost/engine";
import { optimiseLine } from "../src/lib/cost/optimise";
import type { TaskType, WorkloadLine } from "../src/lib/cost/types";
import { getModelById } from "../src/lib/pricing/models";

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 1_000_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 200,
    taskType: "code_generation",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.5,
    batchableShare: 0.4,
    ...overrides,
  };
}

describe("cost engine & optimiseLine", () => {
  it("gives zero caching savings from a replaced model (no double counting)", () => {
    // gpt-6.3-astra supports caching ($8.00 -> $0.40), whereas the cheapest
    // "mid" replacement (mistral-small-latest, $0.15/$0.60) has cachedInputPerMTok: null.
    const line = makeLine({
      modelId: "gpt-6.3-astra",
      taskType: "code_generation",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.8,
      batchableShare: 0,
    });

    const oldModel = getModelById("gpt-6.3-astra");
    expect(oldModel).toBeDefined();
    expect(promptCachingSavings(line, oldModel!)).toBeGreaterThan(0);

    const report = optimiseLine(line);
    expect(report.recommendedModel.id).toBe("mistral-small-latest");
    expect(report.recommendedModel.price.cachedInputPerMTok).toBeNull();
    expect(report.savingsByLever.promptCaching).toBe(0);
    expect(report.costAfterStep.afterPromptCaching).toBe(
      report.costAfterStep.afterDowngrade,
    );
  });

  it('flags total savings under $50/month as "honest small savings"', () => {
    const smallWorkload = makeLine({
      modelId: "gpt-6-luna",
      requestsPerMonth: 100_000,
      avgInputTokens: 200,
      avgOutputTokens: 50,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.5,
    });

    const report = optimiseLine(smallWorkload);
    expect(report.totalSavings).toBeGreaterThan(0);
    expect(report.totalSavings).toBeLessThan(50);
    expect(report.honestSmallSavings).toBe(true);
    expect(report.savingsFlag).toBe("honest small savings");
    expect(report.reason).toContain("honest small savings");
  });

  it("returns zero savings for null cache price or null batch discount", () => {
    const line = makeLine({
      repeatedPrefixShare: 0.9,
      batchableShare: 0.9,
    });

    const mistralSmall = getModelById("mistral-small-latest");
    const deepseekPro = getModelById("deepseek-v4-pro");
    expect(mistralSmall).toBeDefined();
    expect(deepseekPro).toBeDefined();

    expect(mistralSmall!.price.cachedInputPerMTok).toBeNull();
    expect(promptCachingSavings(line, mistralSmall!)).toBe(0);

    expect(deepseekPro!.price.batchDiscount).toBeNull();
    expect(batchSavings(line, deepseekPro!)).toBe(0);
  });

  it("ensures all lever savings sum exactly to total reduction", () => {
    // Claude Opus 5.5 -> Mistral 5 Flash (or Mistral Small 4) with caching, batch,
    // routing to small tier, and committed capacity all active.
    const line = makeLine({
      modelId: "claude-opus-5-5",
      requestsPerMonth: 2_000_000,
      avgInputTokens: 1_200,
      avgOutputTokens: 300,
      taskType: "rag_qa",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.6,
      batchableShare: 0.5,
    });

    const report = optimiseLine(line);
    const {
      modelDowngrade,
      promptCaching,
      batch,
      routing,
      committedCapacity,
    } = report.savingsByLever;

    expect(modelDowngrade).toBeGreaterThan(0);
    expect(batch).toBeGreaterThan(0);
    expect(routing).toBeGreaterThan(0);
    expect(committedCapacity).toBeGreaterThan(0);

    const sumOfLevers =
      modelDowngrade + promptCaching + batch + routing + committedCapacity;
    const totalReduction = report.baselineMonthlyCost - report.finalMonthlyCost;

    expect(sumOfLevers).toBeCloseTo(totalReduction, 10);
    expect(report.totalSavings).toBeCloseTo(totalReduction, 10);
    expect(report.honestSmallSavings).toBe(false);
    expect(report.savingsFlag).toBeNull();
  });

  it("never recommends a non-frontier model when qualityRequirement is must_stay_frontier", () => {
    const tasks: readonly TaskType[] = [
      "chat",
      "classification_extraction",
      "summarisation",
      "code_generation",
      "rag_qa",
      "agentic",
    ];

    for (const taskType of tasks) {
      const line = makeLine({
        modelId: "gpt-6.3-astra",
        taskType,
        qualityRequirement: "must_stay_frontier",
      });

      const downgrade = downgradeOption(line);
      expect(downgrade.recommendedModel.qualityTier).toBe("frontier");

      const report = optimiseLine(line);
      expect(report.recommendedModel.qualityTier).toBe("frontier");
      expect(report.routedCheapModel).toBeNull();
      expect(report.savingsByLever.routing).toBe(0);
    }
  });

  it("allows small tier only for classification_extraction and summarisation under cheapest_that_works", () => {
    const smallAllowedLine = makeLine({
      modelId: "gpt-6.3-astra",
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
    });
    expect(downgradeOption(smallAllowedLine).recommendedModel.qualityTier).toBe(
      "small",
    );

    const midRequiredLine = makeLine({
      modelId: "gpt-6.3-astra",
      taskType: "code_generation",
      qualityRequirement: "cheapest_that_works",
    });
    expect(downgradeOption(midRequiredLine).recommendedModel.qualityTier).toBe(
      "mid",
    );
  });

  it("preserves unrounded intermediate dollar math and rounds only at display", () => {
    const line = makeLine({
      modelId: "mistral-5-nano",
      requestsPerMonth: 123_456,
      avgInputTokens: 333,
      avgOutputTokens: 111,
    });

    const baseline = currentMonthlyCost(line);
    // 123,456 * (333 * 0.105 + 111 * 0.30) / 1,000,000 = 8.42772384
    expect(baseline).toBeCloseTo(8.42772384, 10);
    expect(Number.isInteger(baseline)).toBe(false);
    expect(formatWholeDollars(baseline)).toBe("$8");

    const model = getModelById("mistral-large-latest")!;
    const cheap = getModelById("mistral-5-nano")!;
    expect(DEFAULT_ROUTING_EASY_SHARE).toBe(0.3);
    expect(routingSavings(line, model, cheap)).toBeCloseTo(
      routingSavings(line, model, cheap, 0.3),
      10,
    );
    expect(committedCapacitySavings(100)).toBeCloseTo(
      100 * ASSUMED_COMMITTED_CAPACITY_DISCOUNT,
      10,
    );
  });
});
