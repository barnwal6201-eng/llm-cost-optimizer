import type { Model } from "../pricing/types";
import {
  ASSUMED_COMMITTED_CAPACITY_DISCOUNT,
  DEFAULT_ROUTING_EASY_SHARE,
  batchSavings,
  committedCapacitySavings,
  currentMonthlyCost,
  downgradeOption,
  findCheapestModel,
  formatWholeDollars,
  promptCachingSavings,
  routingSavings,
} from "./engine";
import type {
  LeverResult,
  LineOptimisationReport,
  WorkloadLine,
} from "./types";

const SMALL_SAVINGS_THRESHOLD_USD = 50;

function selectRoutingTarget(
  line: WorkloadLine,
  activeModel: Model,
): Model | null {
  // Never route to a non-frontier model when frontier quality is strictly required.
  if (line.qualityRequirement === "must_stay_frontier") {
    return null;
  }

  const candidate = findCheapestModel(line, ["small"], {
    preferModelId: activeModel.id,
  });
  if (!candidate || candidate.id === activeModel.id) {
    return null;
  }

  return candidate;
}

function buildReason(params: {
  currentModel: Model;
  recommendedModel: Model;
  routedCheapModel: Model | null;
  baselineMonthlyCost: number;
  finalMonthlyCost: number;
  totalSavings: number;
  honestSmallSavings: boolean;
  steps: readonly LeverResult[];
}): string {
  const {
    currentModel,
    recommendedModel,
    routedCheapModel,
    baselineMonthlyCost,
    finalMonthlyCost,
    totalSavings,
    honestSmallSavings,
    steps,
  } = params;

  if (totalSavings <= 0) {
    return `Keep ${currentModel.displayName}; no additional cost reductions apply at ${formatWholeDollars(baselineMonthlyCost)}/mo.`;
  }

  const modelAction =
    recommendedModel.id !== currentModel.id
      ? `Switch from ${currentModel.displayName} to ${recommendedModel.displayName}`
      : `Keep ${currentModel.displayName}`;

  const extraLevers: string[] = [];
  for (const step of steps) {
    if (!step.applied || step.lever === "model_downgrade") {
      continue;
    }
    if (step.lever === "prompt_caching") {
      extraLevers.push("prompt caching");
    } else if (step.lever === "batch") {
      extraLevers.push("batch processing");
    } else if (step.lever === "routing" && routedCheapModel) {
      extraLevers.push(`routing easy requests to ${routedCheapModel.displayName}`);
    } else if (step.lever === "committed_capacity") {
      extraLevers.push("committed capacity");
    }
  }

  const leverClause =
    extraLevers.length > 0 ? ` and apply ${extraLevers.join(", ")}` : "";
  const smallFlagNote = honestSmallSavings ? " (honest small savings)" : "";

  return `${modelAction}${leverClause} to save ${formatWholeDollars(totalSavings)}/mo, reducing spend from ${formatWholeDollars(baselineMonthlyCost)}/mo to ${formatWholeDollars(finalMonthlyCost)}/mo${smallFlagNote}.`;
}

/**
 * Optimises a single workload line by applying five deterministic levers in a
 * fixed order so no two levers double count the same spend:
 *
 * 1. Model downgrade (changes the base model and per-token rates first; all
 *    subsequent levers must run against the new model's price card, not the old one).
 * 2. Prompt caching (reduces uncached input spend on the new model before any
 *    request-level percentage discount is applied).
 * 3. Batch API (applies to `batchableShare` of the remaining post-caching cost).
 * 4. Routing (scales `easyShare` savings against the remaining post-batch cost
 *    so previously discounted spend is not discounted a second time).
 * 5. Committed capacity (applies the assumed flat 20% volume commitment discount
 *    last, on whatever net spend remains).
 */
export function optimiseLine(line: WorkloadLine): LineOptimisationReport {
  const baselineMonthlyCost = currentMonthlyCost(line);

  // 1. Model downgrade
  const downgrade = downgradeOption(line);
  const currentModel = downgrade.currentModel;
  const recommendedModel = downgrade.recommendedModel;
  const costAfterDowngrade = downgrade.recommendedMonthlyCost;
  const downgradeSavings = baselineMonthlyCost - costAfterDowngrade;

  // 2. Prompt caching (evaluated strictly on the recommended model, never the replaced one)
  const rawCachingSavings = promptCachingSavings(line, recommendedModel);
  const cachingSavings = Math.min(costAfterDowngrade, rawCachingSavings);
  const costAfterPromptCaching = costAfterDowngrade - cachingSavings;

  // 3. Batch (applied to the remaining cost after caching)
  const batchLeverSavings = Math.min(
    costAfterPromptCaching,
    batchSavings(line, recommendedModel, costAfterPromptCaching),
  );
  const costAfterBatch = costAfterPromptCaching - batchLeverSavings;

  // 4. Routing (scaled to remaining post-batch cost so earlier discounts are not double counted)
  const routingTarget = selectRoutingTarget(line, recommendedModel);
  const rawRoutingSavings = routingTarget
    ? routingSavings(
        line,
        recommendedModel,
        routingTarget,
        DEFAULT_ROUTING_EASY_SHARE,
      )
    : 0;
  const routingShareOfDowngradedCost =
    costAfterDowngrade > 0 ? rawRoutingSavings / costAfterDowngrade : 0;
  const routingLeverSavings =
    rawRoutingSavings > 0
      ? Math.min(costAfterBatch, costAfterBatch * routingShareOfDowngradedCost)
      : 0;
  const routedCheapModel = routingLeverSavings > 0 ? routingTarget : null;
  const costAfterRouting = costAfterBatch - routingLeverSavings;

  // 5. Committed capacity (assumed flat 20% applied last on remaining cost)
  const committedLeverSavings = Math.min(
    costAfterRouting,
    committedCapacitySavings(costAfterRouting),
  );
  const costAfterCommittedCapacity = costAfterRouting - committedLeverSavings;

  const finalMonthlyCost = costAfterCommittedCapacity;
  const totalSavings = baselineMonthlyCost - finalMonthlyCost;
  const honestSmallSavings = totalSavings < SMALL_SAVINGS_THRESHOLD_USD;
  const savingsFlag = honestSmallSavings ? "honest small savings" : null;

  const steps: LeverResult[] = [
    {
      lever: "model_downgrade",
      costBefore: baselineMonthlyCost,
      costAfter: costAfterDowngrade,
      savings: downgradeSavings,
      applied: downgradeSavings > 0,
      detail:
        recommendedModel.id !== currentModel.id
          ? `Downgraded from ${currentModel.displayName} to ${recommendedModel.displayName}.`
          : `Kept ${currentModel.displayName}; no cheaper eligible model.`,
    },
    {
      lever: "prompt_caching",
      costBefore: costAfterDowngrade,
      costAfter: costAfterPromptCaching,
      savings: cachingSavings,
      applied: cachingSavings > 0,
      detail:
        recommendedModel.price.cachedInputPerMTok === null
          ? `${recommendedModel.displayName} has no cache read price.`
          : `Applied prompt caching on ${Math.round(line.repeatedPrefixShare * 100)}% of input tokens for ${recommendedModel.displayName}.`,
    },
    {
      lever: "batch",
      costBefore: costAfterPromptCaching,
      costAfter: costAfterBatch,
      savings: batchLeverSavings,
      applied: batchLeverSavings > 0,
      detail:
        recommendedModel.price.batchDiscount === null
          ? `${recommendedModel.displayName} has no Batch API discount.`
          : `Applied batch multiplier (${recommendedModel.price.batchDiscount}) to ${Math.round(line.batchableShare * 100)}% of remaining cost.`,
    },
    {
      lever: "routing",
      costBefore: costAfterBatch,
      costAfter: costAfterRouting,
      savings: routingLeverSavings,
      applied: routingLeverSavings > 0,
      detail: routedCheapModel
        ? `Assumed ${Math.round(DEFAULT_ROUTING_EASY_SHARE * 100)}% easy requests routed to ${routedCheapModel.displayName}.`
        : "No cheaper eligible routing target available.",
    },
    {
      lever: "committed_capacity",
      costBefore: costAfterRouting,
      costAfter: costAfterCommittedCapacity,
      savings: committedLeverSavings,
      applied: committedLeverSavings > 0,
      detail: `Applied assumed ${Math.round(ASSUMED_COMMITTED_CAPACITY_DISCOUNT * 100)}% committed capacity discount on remaining spend.`,
    },
  ];

  const reason = buildReason({
    currentModel,
    recommendedModel,
    routedCheapModel,
    baselineMonthlyCost,
    finalMonthlyCost,
    totalSavings,
    honestSmallSavings,
    steps,
  });

  return {
    line,
    currentModel,
    recommendedModel,
    routedCheapModel,
    baselineMonthlyCost,
    finalMonthlyCost,
    totalSavings,
    honestSmallSavings,
    savingsFlag,
    costAfterStep: {
      afterDowngrade: costAfterDowngrade,
      afterPromptCaching: costAfterPromptCaching,
      afterBatch: costAfterBatch,
      afterRouting: costAfterRouting,
      afterCommittedCapacity: costAfterCommittedCapacity,
    },
    savingsByLever: {
      modelDowngrade: downgradeSavings,
      promptCaching: cachingSavings,
      batch: batchLeverSavings,
      routing: routingLeverSavings,
      committedCapacity: committedLeverSavings,
    },
    steps,
    reason,
  };
}
