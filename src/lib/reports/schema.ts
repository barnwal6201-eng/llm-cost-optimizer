import { z } from "zod";
import type { WorkloadResultsSummary } from "@/lib/cost/results";
import type {
  LeverResult,
  LineOptimisationReport,
  WorkloadLine,
} from "@/lib/cost/types";
import {
  ProviderSchema,
  QualityRequirementSchema,
  TaskTypeSchema,
} from "@/lib/intake/schema";
import type { Model } from "@/lib/pricing/types";

const QualityTierSchema = z.enum(["frontier", "mid", "small"]);

const LeverNameSchema = z.enum([
  "model_downgrade",
  "prompt_caching",
  "batch",
  "routing",
  "committed_capacity",
]);

const ModelPriceSchema = z
  .object({
    inputPerMTok: z.number().finite().nonnegative(),
    outputPerMTok: z.number().finite().nonnegative(),
    cachedInputPerMTok: z.number().finite().nonnegative().nullable(),
    batchDiscount: z.number().finite().positive().max(1).nullable(),
    sourceUrl: z.string().url(),
    checkedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .strict();

const ModelSchema = z
  .object({
    id: z.string().min(1),
    provider: ProviderSchema,
    displayName: z.string().min(1),
    qualityTier: QualityTierSchema,
    price: ModelPriceSchema,
  })
  .strict();

const ReportWorkloadLineSchema = z
  .object({
    modelId: z.string().min(1),
    requestsPerMonth: z.number().finite().nonnegative(),
    avgInputTokens: z.number().finite().nonnegative(),
    avgOutputTokens: z.number().finite().nonnegative(),
    taskType: TaskTypeSchema,
    qualityRequirement: QualityRequirementSchema,
    repeatedPrefixShare: z.number().finite().min(0).max(1),
    batchableShare: z.number().finite().min(0).max(1),
  })
  .strict();

const LeverResultSchema = z
  .object({
    lever: LeverNameSchema,
    costBefore: z.number().finite().nonnegative(),
    costAfter: z.number().finite().nonnegative(),
    savings: z.number().finite(),
    applied: z.boolean(),
    detail: z.string().min(1),
  })
  .strict();

const CostAfterStepSchema = z
  .object({
    afterDowngrade: z.number().finite().nonnegative(),
    afterPromptCaching: z.number().finite().nonnegative(),
    afterBatch: z.number().finite().nonnegative(),
    afterRouting: z.number().finite().nonnegative(),
    afterCommittedCapacity: z.number().finite().nonnegative(),
  })
  .strict();

const LeverTotalsSchema = z
  .object({
    modelDowngrade: z.number().finite(),
    promptCaching: z.number().finite().nonnegative(),
    batch: z.number().finite().nonnegative(),
    routing: z.number().finite().nonnegative(),
    committedCapacity: z.number().finite().nonnegative(),
  })
  .strict();

const LineOptimisationReportSchema = z
  .object({
    line: ReportWorkloadLineSchema,
    currentModel: ModelSchema,
    recommendedModel: ModelSchema,
    routedCheapModel: ModelSchema.nullable(),
    baselineMonthlyCost: z.number().finite().nonnegative(),
    finalMonthlyCost: z.number().finite().nonnegative(),
    totalSavings: z.number().finite(),
    honestSmallSavings: z.boolean(),
    savingsFlag: z.literal("honest small savings").nullable(),
    qualityRequirementMet: z.boolean(),
    costAfterStep: CostAfterStepSchema,
    savingsByLever: LeverTotalsSchema,
    steps: z.array(LeverResultSchema).min(1),
    reason: z.string().min(1),
  })
  .strict();

const ModelOptionSummarySchema = z
  .object({
    model: ModelSchema,
    monthlyCost: z.number().finite().nonnegative(),
    inputPerMTok: z.number().finite().nonnegative(),
    outputPerMTok: z.number().finite().nonnegative(),
    qualityTier: QualityTierSchema,
    isCurrent: z.boolean(),
    isRecommended: z.boolean(),
    tradeOff: z.string().min(1),
  })
  .strict();

const LineResultEntrySchema = z
  .object({
    report: LineOptimisationReportSchema,
    topOptions: z.array(ModelOptionSummarySchema).min(1).max(3),
  })
  .strict();

const SavingsOutcomeSchema = z
  .object({
    kind: z.enum(["meterline_cta", "honest_small_or_efficient", "standard"]),
    title: z.string().min(1),
    description: z.string().min(1),
  })
  .strict();

/**
 * Strict schema for public report payloads: accepts only spend numbers,
 * savings breakdown, and deterministic line results. Rejects free-text
 * intake descriptions, emails, and any extra keys.
 */
export const PublicReportPayloadSchema = z
  .object({
    lineEntries: z.array(LineResultEntrySchema).min(1).max(10),
    currentMonthlySpend: z.number().finite().nonnegative(),
    optimisedMonthlySpend: z.number().finite().nonnegative(),
    monthlySavings: z.number().finite(),
    annualSavings: z.number().finite(),
    leverTotals: LeverTotalsSchema,
    alreadyEfficient: z.boolean(),
    outcome: SavingsOutcomeSchema,
  })
  .strict() satisfies z.ZodType<WorkloadResultsSummary>;

export const ReportPayloadSchema = PublicReportPayloadSchema;

export type PublicReportPayload = z.infer<typeof PublicReportPayloadSchema>;
export type ReportPayload = PublicReportPayload;

function pickModel(model: Model): Model {
  return {
    id: model.id,
    provider: model.provider,
    displayName: model.displayName,
    qualityTier: model.qualityTier,
    price: {
      inputPerMTok: model.price.inputPerMTok,
      outputPerMTok: model.price.outputPerMTok,
      cachedInputPerMTok: model.price.cachedInputPerMTok,
      batchDiscount: model.price.batchDiscount,
      sourceUrl: model.price.sourceUrl,
      checkedOn: model.price.checkedOn,
    },
  };
}

function pickWorkloadLine(line: WorkloadLine): WorkloadLine {
  return {
    modelId: line.modelId,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchableShare: line.batchableShare,
  };
}

function pickLeverStep(step: LeverResult): LeverResult {
  return {
    lever: step.lever,
    costBefore: step.costBefore,
    costAfter: step.costAfter,
    savings: step.savings,
    applied: step.applied,
    detail: step.detail,
  };
}

function pickLineReport(
  report: LineOptimisationReport,
): z.infer<typeof LineOptimisationReportSchema> {
  return {
    line: pickWorkloadLine(report.line),
    currentModel: pickModel(report.currentModel),
    recommendedModel: pickModel(report.recommendedModel),
    routedCheapModel: report.routedCheapModel
      ? pickModel(report.routedCheapModel)
      : null,
    baselineMonthlyCost: report.baselineMonthlyCost,
    finalMonthlyCost: report.finalMonthlyCost,
    totalSavings: report.totalSavings,
    honestSmallSavings: report.honestSmallSavings,
    savingsFlag: report.savingsFlag,
    qualityRequirementMet: report.qualityRequirementMet,
    costAfterStep: {
      afterDowngrade: report.costAfterStep.afterDowngrade,
      afterPromptCaching: report.costAfterStep.afterPromptCaching,
      afterBatch: report.costAfterStep.afterBatch,
      afterRouting: report.costAfterStep.afterRouting,
      afterCommittedCapacity: report.costAfterStep.afterCommittedCapacity,
    },
    savingsByLever: {
      modelDowngrade: report.savingsByLever.modelDowngrade,
      promptCaching: report.savingsByLever.promptCaching,
      batch: report.savingsByLever.batch,
      routing: report.savingsByLever.routing,
      committedCapacity: report.savingsByLever.committedCapacity,
    },
    steps: report.steps.map(pickLeverStep),
    reason: report.reason,
  };
}

/**
 * Builds a clean public report payload from an explicit whitelist of fields,
 * stripping intake-only keys (such as `provider`, `inferred`, `localId`),
 * free-text descriptions, and any unexpected properties.
 */
export function buildReportPayload(
  summary: WorkloadResultsSummary,
): PublicReportPayload {
  return {
    lineEntries: summary.lineEntries.map((entry) => ({
      report: pickLineReport(entry.report),
      topOptions: entry.topOptions.map((option) => ({
        model: pickModel(option.model),
        monthlyCost: option.monthlyCost,
        inputPerMTok: option.inputPerMTok,
        outputPerMTok: option.outputPerMTok,
        qualityTier: option.qualityTier,
        isCurrent: option.isCurrent,
        isRecommended: option.isRecommended,
        tradeOff: option.tradeOff,
      })),
    })),
    currentMonthlySpend: summary.currentMonthlySpend,
    optimisedMonthlySpend: summary.optimisedMonthlySpend,
    monthlySavings: summary.monthlySavings,
    annualSavings: summary.annualSavings,
    leverTotals: {
      modelDowngrade: summary.leverTotals.modelDowngrade,
      promptCaching: summary.leverTotals.promptCaching,
      batch: summary.leverTotals.batch,
      routing: summary.leverTotals.routing,
      committedCapacity: summary.leverTotals.committedCapacity,
    },
    alreadyEfficient: summary.alreadyEfficient,
    outcome: {
      kind: summary.outcome.kind,
      title: summary.outcome.title,
      description: summary.outcome.description,
    },
  };
}
