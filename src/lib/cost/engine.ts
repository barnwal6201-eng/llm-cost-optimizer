import { MODELS, getModelById } from "../pricing/models";
import type { Model, Provider, QualityTier } from "../pricing/types";
import type {
  DowngradeOption,
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from "./types";

const TOKENS_PER_MILLION = 1_000_000;

/**
 * Assumed fraction (30%) of requests that are simple enough to route to a
 * cheaper model when routing is enabled. Tunable via the `easyShare` parameter.
 */
export const DEFAULT_ROUTING_EASY_SHARE = 0.3;

/**
 * Assumed flat 20% discount off remaining spend via committed capacity /
 * reserved throughput contracts. Treated strictly as an assumption.
 */
export const ASSUMED_COMMITTED_CAPACITY_DISCOUNT = 0.2;

/**
 * Maps each (qualityRequirement, taskType) pair to acceptable QualityTiers.
 * - must_stay_frontier: strictly "frontier" for every task type where top-end
 *   reasoning or accuracy cannot be compromised.
 * - good_enough: allows "frontier" or "mid" across all task types, unlocking
 *   mid-tier savings while preserving strong instruction-following and code quality.
 * - cheapest_that_works: permits "small" models only for bounded, structured tasks
 *   (classification_extraction and summarisation); open-ended or multi-step tasks
 *   (chat, code_generation, rag_qa, agentic) require "mid" or better to avoid
 *   unacceptable quality regressions.
 */
export const ALLOWED_TIERS_BY_REQUIREMENT: Record<
  QualityRequirement,
  Record<TaskType, readonly QualityTier[]>
> = {
  must_stay_frontier: {
    chat: ["frontier"],
    classification_extraction: ["frontier"],
    summarisation: ["frontier"],
    code_generation: ["frontier"],
    rag_qa: ["frontier"],
    agentic: ["frontier"],
  },
  good_enough: {
    chat: ["frontier", "mid"],
    classification_extraction: ["frontier", "mid"],
    summarisation: ["frontier", "mid"],
    code_generation: ["frontier", "mid"],
    rag_qa: ["frontier", "mid"],
    agentic: ["frontier", "mid"],
  },
  cheapest_that_works: {
    chat: ["frontier", "mid"],
    classification_extraction: ["frontier", "mid", "small"],
    summarisation: ["frontier", "mid", "small"],
    code_generation: ["frontier", "mid"],
    rag_qa: ["frontier", "mid"],
    agentic: ["frontier", "mid"],
  },
};

function clampShare(share: number): number {
  if (!Number.isFinite(share)) {
    return 0;
  }
  return Math.min(1, Math.max(0, share));
}

export function requireModel(modelId: string): Model {
  const model = getModelById(modelId);
  if (!model) {
    throw new Error(`Unknown model id: "${modelId}"`);
  }
  return model;
}

/** Computes unrounded monthly list cost in USD for a workload on a specific model. */
export function monthlyCostForModel(line: WorkloadLine, model: Model): number {
  const requests = Math.max(0, line.requestsPerMonth);
  const inputTokens = Math.max(0, line.avgInputTokens);
  const outputTokens = Math.max(0, line.avgOutputTokens);

  return (
    (requests *
      (inputTokens * model.price.inputPerMTok +
        outputTokens * model.price.outputPerMTok)) /
    TOKENS_PER_MILLION
  );
}

/** Baseline monthly list cost in USD for the workload's current model. */
export function currentMonthlyCost(line: WorkloadLine): number {
  return monthlyCostForModel(line, requireModel(line.modelId));
}

/**
 * Computes monthly cost of running `line` on `model` after applying all
 * supported model-specific discounts (prompt caching, then batch API).
 */
export function effectiveCostForModel(line: WorkloadLine, model: Model): number {
  const listCost = monthlyCostForModel(line, model);
  const cacheSaved = Math.min(listCost, promptCachingSavings(line, model));
  const postCachingCost = listCost - cacheSaved;
  const batchSaved = Math.min(
    postCachingCost,
    batchSavings(line, model, postCachingCost),
  );
  return postCachingCost - batchSaved;
}

/**
 * Finds the cheapest model in `MODELS` matching `allowedTiers` (and optionally
 * restricted to `provider`), breaking exact cost ties in favor of `preferModelId`.
 */
export function findCheapestModel(
  line: WorkloadLine,
  allowedTiers: readonly QualityTier[],
  options?: {
    provider?: Provider;
    preferModelId?: string;
    useEffectiveCost?: boolean;
  },
): Model | null {
  const candidates = MODELS.filter((model) => {
    if (!allowedTiers.includes(model.qualityTier)) {
      return false;
    }
    if (options?.provider && model.provider !== options.provider) {
      return false;
    }
    return true;
  });

  if (candidates.length === 0) {
    return null;
  }

  const costFn = options?.useEffectiveCost
    ? effectiveCostForModel
    : monthlyCostForModel;

  let best = candidates[0];
  let bestCost = costFn(line, best);

  for (let i = 1; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    const candidateCost = costFn(line, candidate);
    const isTie = Math.abs(candidateCost - bestCost) < 1e-12;
    if (
      candidateCost < bestCost - 1e-12 ||
      (isTie && candidate.id === options?.preferModelId)
    ) {
      best = candidate;
      bestCost = candidateCost;
    }
  }

  return best;
}

/**
 * Finds the cheapest eligible model (same-provider and cross-provider) whose
 * qualityTier meets the requirement for `line.taskType`, comparing models after
 * all supported discounts (prompt caching and batching), including staying.
 *
 * When the current model does not meet `allowedTiers` (e.g. a small model with
 * `must_stay_frontier`), never keeps the ineligible model: returns the cheapest
 * eligible model and flags `qualityRequirementMet = false`.
 */
export function downgradeOption(line: WorkloadLine): DowngradeOption {
  const currentModel = requireModel(line.modelId);
  const currentListCost = monthlyCostForModel(line, currentModel);
  const currentEffectiveCost = effectiveCostForModel(line, currentModel);
  const allowedTiers =
    ALLOWED_TIERS_BY_REQUIREMENT[line.qualityRequirement][line.taskType];
  const currentMeetsRequirement = allowedTiers.includes(
    currentModel.qualityTier,
  );

  const sameProviderCandidate = findCheapestModel(line, allowedTiers, {
    provider: currentModel.provider,
    preferModelId: currentMeetsRequirement ? currentModel.id : undefined,
    useEffectiveCost: true,
  });

  const crossProviderCandidate = findCheapestModel(line, allowedTiers, {
    preferModelId:
      sameProviderCandidate?.id ??
      (currentMeetsRequirement ? currentModel.id : undefined),
    useEffectiveCost: true,
  });

  let sameProviderBest: Model;
  let crossProviderBest: Model;
  let recommendedModel: Model;

  if (currentMeetsRequirement) {
    sameProviderBest =
      sameProviderCandidate &&
      effectiveCostForModel(line, sameProviderCandidate) <=
        currentEffectiveCost + 1e-12
        ? sameProviderCandidate
        : currentModel;

    crossProviderBest =
      crossProviderCandidate &&
      effectiveCostForModel(line, crossProviderCandidate) <=
        currentEffectiveCost + 1e-12
        ? crossProviderCandidate
        : currentModel;

    const sameEffective = effectiveCostForModel(line, sameProviderBest);
    const crossEffective = effectiveCostForModel(line, crossProviderBest);

    // Prefer staying on the same provider when a cross-provider switch saves nothing extra.
    recommendedModel =
      crossEffective < sameEffective - 1e-12
        ? crossProviderBest
        : sameProviderBest;
  } else {
    // Current model does not meet the required tier (e.g. small model + must_stay_frontier).
    sameProviderBest = sameProviderCandidate ?? currentModel;
    crossProviderBest = crossProviderCandidate ?? currentModel;
    recommendedModel = crossProviderBest;
  }

  const recommendedListCost = monthlyCostForModel(line, recommendedModel);
  const qualityRequirementMessage = currentMeetsRequirement
    ? null
    : line.qualityRequirement === "must_stay_frontier"
      ? "Your requirement needs a frontier model; this is the cheapest one that meets it."
      : `Your requirement needs a ${allowedTiers.join(" or ")} model; this is the cheapest one that meets it.`;

  return {
    currentModel,
    sameProviderBest,
    crossProviderBest,
    recommendedModel,
    currentMonthlyCost: currentListCost,
    recommendedMonthlyCost: recommendedListCost,
    savings: currentListCost - recommendedListCost,
    qualityRequirementMet: currentMeetsRequirement,
    qualityRequirementMessage,
  };
}

/**
 * Monthly savings from prompt caching on `repeatedPrefixShare` of input tokens.
 * Returns 0 if the model has no verified cache read price.
 */
export function promptCachingSavings(line: WorkloadLine, model: Model): number {
  const cachedPrice = model.price.cachedInputPerMTok;
  if (cachedPrice === null) {
    return 0;
  }

  const share = clampShare(line.repeatedPrefixShare);
  const requests = Math.max(0, line.requestsPerMonth);
  const inputTokens = Math.max(0, line.avgInputTokens);
  const priceDelta = Math.max(0, model.price.inputPerMTok - cachedPrice);

  return (requests * inputTokens * share * priceDelta) / TOKENS_PER_MILLION;
}

/**
 * Monthly savings on `batchableShare` of cost using `model.price.batchDiscount`.
 * `remainingCost` defaults to the model's uncached list cost; the optimiser passes
 * the post-caching cost so batch and caching discounts do not double count.
 */
export function batchSavings(
  line: WorkloadLine,
  model: Model,
  remainingCost?: number,
): number {
  const batchMultiplier = model.price.batchDiscount;
  if (batchMultiplier === null) {
    return 0;
  }

  const baseCost =
    remainingCost !== undefined
      ? Math.max(0, remainingCost)
      : monthlyCostForModel(line, model);
  const share = clampShare(line.batchableShare);
  const discountFraction = Math.max(0, 1 - batchMultiplier);

  return baseCost * share * discountFraction;
}

/**
 * Monthly savings when an assumed `easyShare` (default 0.3, an assumption) of
 * requests are routed from `currentModel` to `cheapModel`, pricing each traffic
 * segment separately with its own rates, caching, and batch discounts.
 */
export function routingSavings(
  line: WorkloadLine,
  currentModel: Model,
  cheapModel: Model,
  // Default 0.3 (30%) is an explicit assumption representing the share of easy requests.
  easyShare: number = DEFAULT_ROUTING_EASY_SHARE,
): number {
  if (currentModel.id === cheapModel.id) {
    return 0;
  }

  const currentEffectiveCost = effectiveCostForModel(line, currentModel);
  const cheapEffectiveCost = effectiveCostForModel(line, cheapModel);
  if (cheapEffectiveCost >= currentEffectiveCost) {
    return 0;
  }

  return Math.max(
    0,
    clampShare(easyShare) * (currentEffectiveCost - cheapEffectiveCost),
  );
}

/**
 * Monthly savings from an assumed flat 20% committed-capacity discount on
 * `currentCost`.
 */
export function committedCapacitySavings(currentCost: number): number {
  if (currentCost <= 0) {
    return 0;
  }
  return currentCost * ASSUMED_COMMITTED_CAPACITY_DISCOUNT;
}

/** Rounds USD amounts to whole dollars for display only (never inside math). */
export function formatWholeDollars(amount: number): string {
  const rounded = Math.round(amount);
  return `$${rounded.toLocaleString("en-US")}`;
}
