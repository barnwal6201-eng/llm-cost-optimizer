import { z } from "zod";
import type {
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from "../cost/types";
import { getModelById } from "../pricing/models";
import type { Provider } from "../pricing/types";

export const INTAKE_MAX_TEXT_LENGTH = 1000;

export const ProviderSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "open-weight-hosted",
]) satisfies z.ZodType<Provider>;

export const TaskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
]) satisfies z.ZodType<TaskType>;

export const QualityRequirementSchema = z.enum([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]) satisfies z.ZodType<QualityRequirement>;

export const InferredWorkloadFieldSchema = z.enum([
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchableShare",
]);

export type InferredWorkloadField = z.infer<typeof InferredWorkloadFieldSchema>;

export const IntakeWorkloadLineSchema = z
  .object({
    provider: ProviderSchema,
    modelId: z.string().min(1),
    requestsPerMonth: z.number().finite().nonnegative(),
    avgInputTokens: z.number().finite().nonnegative(),
    avgOutputTokens: z.number().finite().nonnegative(),
    taskType: TaskTypeSchema,
    qualityRequirement: QualityRequirementSchema,
    repeatedPrefixShare: z.number().finite().min(0).max(1),
    batchableShare: z.number().finite().min(0).max(1),
    inferred: z.array(InferredWorkloadFieldSchema),
  })
  .superRefine((line, ctx) => {
    const model = getModelById(line.modelId);
    if (!model) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: `Unknown modelId "${line.modelId}"`,
      });
      return;
    }

    if (model.provider !== line.provider) {
      ctx.addIssue({
        code: "custom",
        path: ["provider"],
        message: `Provider "${line.provider}" does not match model "${line.modelId}" (${model.provider})`,
      });
    }
  });

export type IntakeWorkloadLine = z.infer<typeof IntakeWorkloadLineSchema> &
  WorkloadLine;

export const IntakePayloadSchema = z.object({
  lines: z.array(IntakeWorkloadLineSchema).min(1).max(10),
});

export type IntakePayload = z.infer<typeof IntakePayloadSchema>;

export const IntakeRequestSchema = z.object({
  text: z
    .string()
    .refine((value) => value.trim().length > 0, {
      message: "Description cannot be empty.",
    })
    .refine((value) => value.length <= INTAKE_MAX_TEXT_LENGTH, {
      message: `Description must be ${INTAKE_MAX_TEXT_LENGTH} characters or fewer.`,
    }),
});

export type IntakeResponse =
  | { ok: true; lines: IntakeWorkloadLine[] }
  | { ok: false; reason: string };
