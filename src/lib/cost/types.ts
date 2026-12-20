import type { Model } from "../pricing/types";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

export interface WorkloadLine {
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Fraction of input tokens sharing a repeated prefix eligible for caching (0 to 1). */
  repeatedPrefixShare: number;
  /** Fraction of requests that can run asynchronously via Batch API (0 to 1). */
  batchableShare: number;
}

export type LeverName =
  | "model_downgrade"
  | "prompt_caching"
  | "batch"
  | "routing"
  | "committed_capacity";

export interface LeverResult {
  lever: LeverName;
  costBefore: number;
  costAfter: number;
  savings: number;
  applied: boolean;
  detail: string;
}

export interface DowngradeOption {
  currentModel: Model;
  sameProviderBest: Model;
  crossProviderBest: Model;
  recommendedModel: Model;
  currentMonthlyCost: number;
  recommendedMonthlyCost: number;
  savings: number;
  qualityRequirementMet: boolean;
  qualityRequirementMessage: string | null;
}

export interface SavingsByLever {
  modelDowngrade: number;
  promptCaching: number;
  batch: number;
  routing: number;
  committedCapacity: number;
}

export interface CostAfterStep {
  afterDowngrade: number;
  afterPromptCaching: number;
  afterBatch: number;
  afterRouting: number;
  afterCommittedCapacity: number;
}

export interface LineOptimisationReport {
  line: WorkloadLine;
  currentModel: Model;
  recommendedModel: Model;
  routedCheapModel: Model | null;
  baselineMonthlyCost: number;
  finalMonthlyCost: number;
  totalSavings: number;
  honestSmallSavings: boolean;
  savingsFlag: "honest small savings" | null;
  qualityRequirementMet: boolean;
  costAfterStep: CostAfterStep;
  savingsByLever: SavingsByLever;
  steps: readonly LeverResult[];
  reason: string;
}
