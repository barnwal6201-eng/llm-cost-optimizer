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
  qualityRequirementMessage: string | null;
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
    qualityRequirementMessage,
  } = params;

  if (qualityRequirementMessage) {
    return `${qualityRequirementMessage} Moving from ${currentModel.displayName} to ${recommendedModel.displayName} changes spend from ${formatWholeDollars(baselineMonthlyCost)}/mo to ${formatWholeDollars(finalMonthlyCost)}/mo.`;
  }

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
 * 1. Model downgrade (compares eligible models after all supported discounts,
 *    including staying on the current model; changes the base model and rates).
 * 2. Prompt caching (reduces uncached input spend on the active model before any
 *    request-level percentage discount is applied).
 * 3. Batch API (applies to `batchableShare` of the remaining post-caching cost).
 * 4. Routing (prices the primary segment on the active model and `easyShare` on
 *    the cheap model separately using each model's own caching and batch rates,
 *    so one model's batch discount is never inherited by the other).
 * 5. Committed capacity (applies the assumed flat 20% volume commitment discount
 *    last, on whatever net spend remains).
 */
export function optimiseLine(line: WorkloadLine): LineOptimisationReport {
  const baselineMonthlyCost = currentMonthlyCost(line);

  // 1. Model downgrade (or upgrade when current model violates qualityRequirement)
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

  // 4. Routing (prices each traffic segment separately with its own rates, caching, and batch discount)
  const routingTarget = selectRoutingTarget(line, recommendedModel);
  const routingLeverSavings = routingTarget
    ? Math.min(
        costAfterBatch,
        routingSavings(
          line,
          recommendedModel,
          routingTarget,
          DEFAULT_ROUTING_EASY_SHARE,
        ),
      )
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
  const honestSmallSavings =
    totalSavings >= 0 && totalSavings < SMALL_SAVINGS_THRESHOLD_USD;
  const savingsFlag = honestSmallSavings ? "honest small savings" : null;

  const steps: LeverResult[] = [
    {
      lever: "model_downgrade",
      costBefore: baselineMonthlyCost,
      costAfter: costAfterDowngrade,
      savings: downgradeSavings,
      applied: downgradeSavings !== 0,
      detail: downgrade.qualityRequirementMessage
        ? downgrade.qualityRequirementMessage
        : recommendedModel.id !== currentModel.id
          ? `Switched from ${currentModel.displayName} to ${recommendedModel.displayName} based on lowest post-discount cost.`
          : `Kept ${currentModel.displayName}; cheapest eligible option after supported discounts.`,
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
        ? `Assumed ${Math.round(DEFAULT_ROUTING_EASY_SHARE * 100)}% easy requests routed to ${routedCheapModel.displayName} using its own discounts.`
        : "No cheaper eligible routing target available after discounts.",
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
    qualityRequirementMessage: downgrade.qualityRequirementMessage,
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
    qualityRequirementMet: downgrade.qualityRequirementMet,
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
