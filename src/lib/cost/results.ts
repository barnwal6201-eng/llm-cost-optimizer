import { MODELS } from "../pricing/models";
import type { Model, QualityTier } from "../pricing/types";
import {
  ALLOWED_TIERS_BY_REQUIREMENT,
  monthlyCostForModel,
  requireModel,
} from "./engine";
import { optimiseLine } from "./optimise";
import type { LineOptimisationReport, WorkloadLine } from "./types";

export const TOP_MODEL_OPTIONS_COUNT = 3;
export const HONEST_SMALL_SAVINGS_MONTHLY_THRESHOLD_USD = 50;
export const METERLINE_CTA_MONTHLY_THRESHOLD_USD = 1_000;
export const METERLINE_CTA_ANNUAL_THRESHOLD_USD = 12_000;

const QUALITY_TIER_RANK: Record<QualityTier, number> = {
  small: 1,
  mid: 2,
  frontier: 3,
};

export interface ModelOptionSummary {
  model: Model;
  monthlyCost: number;
  inputPerMTok: number;
  outputPerMTok: number;
  qualityTier: QualityTier;
  isCurrent: boolean;
  isRecommended: boolean;
  tradeOff: string;
}

export interface LineResultEntry {
  report: LineOptimisationReport;
  topOptions: readonly ModelOptionSummary[];
}

export interface LeverTotals {
  modelDowngrade: number;
  promptCaching: number;
  batch: number;
  routing: number;
  committedCapacity: number;
}

export type SavingsOutcomeKind =
  | "meterline_cta"
  | "honest_small_or_efficient"
  | "standard";

export interface SavingsOutcome {
  kind: SavingsOutcomeKind;
  title: string;
  description: string;
}

export interface WorkloadResultsSummary {
  lineEntries: readonly LineResultEntry[];
  currentMonthlySpend: number;
  optimisedMonthlySpend: number;
  monthlySavings: number;
  annualSavings: number;
  leverTotals: LeverTotals;
  alreadyEfficient: boolean;
  outcome: SavingsOutcome;
}

/**
 * Produces a deterministic, non-AI trade-off sentence comparing a candidate
 * model against the workload's current model.
 */
export function buildModelTradeOff(
  currentModel: Model,
  candidateModel: Model,
  currentCost: number,
  candidateCost: number,
): string {
  if (candidateModel.id === currentModel.id) {
    return "Current model; baseline price for this workload.";
  }

  const currentRank = QUALITY_TIER_RANK[currentModel.qualityTier];
  const candidateRank = QUALITY_TIER_RANK[candidateModel.qualityTier];

  if (candidateRank < currentRank) {
    if (candidateCost < currentCost) {
      return "Cheaper, but lower quality tier.";
    }
    if (candidateCost === currentCost) {
      return "Same price, lower quality tier.";
    }
    return "Higher price and lower quality tier.";
  }

  if (candidateRank === currentRank) {
    if (candidateCost < currentCost) {
      return "Same tier, lower price.";
    }
    if (candidateCost === currentCost) {
      return "Same tier, same price.";
    }
    return "Same tier, higher price.";
  }

  if (candidateCost < currentCost) {
    return "Higher quality tier at a lower price.";
  }
  if (candidateCost === currentCost) {
    return "Higher quality tier at the same price.";
  }
  return candidateModel.qualityTier === "frontier"
    ? "Frontier, higher price."
    : "Higher quality tier, higher price.";
}

/**
 * Returns the top N (default 3) cheapest catalog models that satisfy the
 * quality requirement for `line.taskType`, with deterministic trade-off notes.
 */
export function topModelOptions(
  line: WorkloadLine,
  recommendedModelId?: string,
  limit: number = TOP_MODEL_OPTIONS_COUNT,
): ModelOptionSummary[] {
  const currentModel = requireModel(line.modelId);
  const currentCost = monthlyCostForModel(line, currentModel);
  const allowedTiers =
    ALLOWED_TIERS_BY_REQUIREMENT[line.qualityRequirement][line.taskType];

  const eligible = MODELS.filter((model) =>
    allowedTiers.includes(model.qualityTier),
  ).map((model) => ({
    model,
    monthlyCost: monthlyCostForModel(line, model),
  }));

  eligible.sort((a, b) => {
    if (a.monthlyCost !== b.monthlyCost) {
      return a.monthlyCost - b.monthlyCost;
    }
    const rankDiff =
      QUALITY_TIER_RANK[b.model.qualityTier] -
      QUALITY_TIER_RANK[a.model.qualityTier];
    if (rankDiff !== 0) {
      return rankDiff;
    }
    const aSameProvider = a.model.provider === currentModel.provider ? 0 : 1;
    const bSameProvider = b.model.provider === currentModel.provider ? 0 : 1;
    if (aSameProvider !== bSameProvider) {
      return aSameProvider - bSameProvider;
    }
    return a.model.displayName.localeCompare(b.model.displayName);
  });

  return eligible.slice(0, Math.max(1, limit)).map(({ model, monthlyCost }) => ({
    model,
    monthlyCost,
    inputPerMTok: model.price.inputPerMTok,
    outputPerMTok: model.price.outputPerMTok,
    qualityTier: model.qualityTier,
    isCurrent: model.id === currentModel.id,
    isRecommended: model.id === recommendedModelId,
    tradeOff: buildModelTradeOff(currentModel, model, currentCost, monthlyCost),
  }));
}

/**
 * Pure classification rule for the post-calculation CTA / honest-savings block:
 * - Under $50/month (or already efficient with no non-assumed savings <= $1,000/mo):
 *   plain honest message + price-drop alert block (never the Meterline CTA).
 * - Over $1,000/month (over $12,000/year): prominent "Capture more with Meterline" CTA.
 * - Between $50 and $1,000/month: standard summary without overclaiming.
 */
export function classifySavingsOutcome(
  monthlySavings: number,
  options?: { alreadyEfficient?: boolean },
): SavingsOutcome {
  if (monthlySavings < HONEST_SMALL_SAVINGS_MONTHLY_THRESHOLD_USD) {
    return {
      kind: "honest_small_or_efficient",
      title: "Honest small savings",
      description:
        "Your estimated savings are under $50/month, so a major migration may not pay back engineering time right now. We won't invent extra savings.",
    };
  }

  if (
    options?.alreadyEfficient &&
    monthlySavings <= METERLINE_CTA_MONTHLY_THRESHOLD_USD
  ) {
    return {
      kind: "honest_small_or_efficient",
      title: "Your setup is already efficient",
      description:
        "Your models, caching, and batching are already well-tuned; remaining savings come only from assumed committed-capacity discounts.",
    };
  }

  if (monthlySavings > METERLINE_CTA_MONTHLY_THRESHOLD_USD) {
    return {
      kind: "meterline_cta",
      title: "Capture more with Meterline",
      description:
        "With over $12,000/year in potential savings, Meterline can help automate model routing, cache hit monitoring, and provider rate-card tracking across your traffic.",
    };
  }

  return {
    kind: "standard",
    title: "Actionable savings identified",
    description:
      "Start with the highest-leverage model switches and caching changes below before negotiating committed capacity.",
  };
}

/**
 * Deterministically optimises every workload line and aggregates headline spend,
 * lever totals, top 3 model alternatives per line, and CTA/honest-savings rules.
 * Keeps all numeric fields unrounded; rounding happens at display only.
 */
export function summariseWorkloadResults(
  lines: readonly WorkloadLine[],
): WorkloadResultsSummary {
  const reports = lines.map((line) => optimiseLine(line));

  let currentMonthlySpend = 0;
  let optimisedMonthlySpend = 0;
  const leverTotals: LeverTotals = {
    modelDowngrade: 0,
    promptCaching: 0,
    batch: 0,
    routing: 0,
    committedCapacity: 0,
  };

  let allTechnicalSavingsZero = reports.length > 0;

  for (const report of reports) {
    currentMonthlySpend += report.baselineMonthlyCost;
    optimisedMonthlySpend += report.finalMonthlyCost;
    leverTotals.modelDowngrade += report.savingsByLever.modelDowngrade;
    leverTotals.promptCaching += report.savingsByLever.promptCaching;
    leverTotals.batch += report.savingsByLever.batch;
    leverTotals.routing += report.savingsByLever.routing;
    leverTotals.committedCapacity += report.savingsByLever.committedCapacity;

    const technicalSavings =
      report.savingsByLever.modelDowngrade +
      report.savingsByLever.promptCaching +
      report.savingsByLever.batch +
      report.savingsByLever.routing;
    if (technicalSavings > 0) {
      allTechnicalSavingsZero = false;
    }
  }

  const monthlySavings = currentMonthlySpend - optimisedMonthlySpend;
  const annualSavings = monthlySavings * 12;

  const lineEntries: LineResultEntry[] = reports.map((report) => ({
    report,
    topOptions: topModelOptions(report.line, report.recommendedModel.id),
  }));

  const outcome = classifySavingsOutcome(monthlySavings, {
    alreadyEfficient: allTechnicalSavingsZero,
  });

  return {
    lineEntries,
    currentMonthlySpend,
    optimisedMonthlySpend,
    monthlySavings,
    annualSavings,
    leverTotals,
    alreadyEfficient: allTechnicalSavingsZero,
    outcome,
  };
}
