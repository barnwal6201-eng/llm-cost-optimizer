import { z } from "zod";
import type { QualityRequirement, TaskType } from "../cost/types";
import { MODELS } from "../pricing/models";
import type { Provider } from "../pricing/types";
import {
  InferredWorkloadFieldSchema,
  IntakeWorkloadLineSchema,
  ProviderSchema,
  QualityRequirementSchema,
  TaskTypeSchema,
  type InferredWorkloadField,
  type IntakeWorkloadLine,
} from "./schema";

export const FORM_STORAGE_KEY = "llm-cost-optimizer:workload-form:v1";

export type FormSourceMode = "empty" | "manual" | "ai_review";

export type WorkloadFieldKey =
  | "provider"
  | "modelId"
  | "requestsPerMonth"
  | "avgInputTokens"
  | "avgOutputTokens"
  | "taskType"
  | "qualityRequirement"
  | "repeatedPrefixShare"
  | "batchableShare";

export type FieldErrors = Partial<Record<WorkloadFieldKey, string>>;

export interface DraftWorkloadLine {
  localId: string;
  provider: Provider;
  modelId: string;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixShare: string;
  batchableShare: string;
  inferred: InferredWorkloadField[];
}

export interface PersistedFormState {
  description: string;
  lines: DraftWorkloadLine[];
  sourceMode: FormSourceMode;
}

const DraftWorkloadLineSchema = z.object({
  localId: z.string().min(1),
  provider: ProviderSchema,
  modelId: z.string().min(1),
  requestsPerMonth: z.string(),
  avgInputTokens: z.string(),
  avgOutputTokens: z.string(),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.string(),
  batchableShare: z.string(),
  inferred: z.array(InferredWorkloadFieldSchema),
});

const PersistedFormStateSchema = z.object({
  description: z.string(),
  lines: z.array(DraftWorkloadLineSchema).min(1),
  sourceMode: z.enum(["empty", "manual", "ai_review"]),
});

export function modelsForProvider(provider: Provider) {
  return MODELS.filter((model) => model.provider === provider);
}

export function defaultModelIdForProvider(provider: Provider): string {
  const match = modelsForProvider(provider)[0];
  return match ? match.id : MODELS[0].id;
}

export function createEmptyLine(localId: string = "line-1"): DraftWorkloadLine {
  const defaultProvider: Provider = "openai";
  return {
    localId,
    provider: defaultProvider,
    modelId: defaultModelIdForProvider(defaultProvider),
    requestsPerMonth: "",
    avgInputTokens: "",
    avgOutputTokens: "",
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: "0",
    batchableShare: "0",
    inferred: [],
  };
}

export function createEmptyFormState(): PersistedFormState {
  return {
    description: "",
    lines: [createEmptyLine("line-1")],
    sourceMode: "empty",
  };
}

export function intakeLineToDraft(
  line: IntakeWorkloadLine,
  index: number,
): DraftWorkloadLine {
  return {
    localId: `line-${index + 1}`,
    provider: line.provider,
    modelId: line.modelId,
    requestsPerMonth: String(line.requestsPerMonth),
    avgInputTokens: String(line.avgInputTokens),
    avgOutputTokens: String(line.avgOutputTokens),
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: String(line.repeatedPrefixShare),
    batchableShare: String(line.batchableShare),
    inferred: [...line.inferred],
  };
}

function parseRequiredNumber(
  raw: string,
  fieldLabel: string,
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: `${fieldLabel} is required.` };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return { ok: false, error: `${fieldLabel} must be a valid number.` };
  }
  return { ok: true, value: parsed };
}

export function validateDraftLine(
  draft: DraftWorkloadLine,
):
  | { valid: true; data: IntakeWorkloadLine; errors: FieldErrors }
  | { valid: false; errors: FieldErrors } {
  const errors: FieldErrors = {};

  const requests = parseRequiredNumber(
    draft.requestsPerMonth,
    "Requests per month",
  );
  if (!requests.ok) {
    errors.requestsPerMonth = requests.error;
  }

  const inputTokens = parseRequiredNumber(
    draft.avgInputTokens,
    "Average input tokens",
  );
  if (!inputTokens.ok) {
    errors.avgInputTokens = inputTokens.error;
  }

  const outputTokens = parseRequiredNumber(
    draft.avgOutputTokens,
    "Average output tokens",
  );
  if (!outputTokens.ok) {
    errors.avgOutputTokens = outputTokens.error;
  }

  const prefixShare = parseRequiredNumber(
    draft.repeatedPrefixShare,
    "Repeated prefix share",
  );
  if (!prefixShare.ok) {
    errors.repeatedPrefixShare = prefixShare.error;
  }

  const batchShare = parseRequiredNumber(
    draft.batchableShare,
    "Batchable share",
  );
  if (!batchShare.ok) {
    errors.batchableShare = batchShare.error;
  }

  // Validate with the shared server Zod schema so client and server enforce identical bounds.
  const candidate = {
    provider: draft.provider,
    modelId: draft.modelId,
    requestsPerMonth: requests.ok ? requests.value : -1,
    avgInputTokens: inputTokens.ok ? inputTokens.value : -1,
    avgOutputTokens: outputTokens.ok ? outputTokens.value : -1,
    taskType: draft.taskType,
    qualityRequirement: draft.qualityRequirement,
    repeatedPrefixShare: prefixShare.ok ? prefixShare.value : -1,
    batchableShare: batchShare.ok ? batchShare.value : -1,
    inferred: draft.inferred,
  };

  const result = IntakeWorkloadLineSchema.safeParse(candidate);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !(field in errors)) {
        const key = field as WorkloadFieldKey;
        if (
          key === "requestsPerMonth" ||
          key === "avgInputTokens" ||
          key === "avgOutputTokens"
        ) {
          errors[key] = "Must be 0 or greater.";
        } else if (
          key === "repeatedPrefixShare" ||
          key === "batchableShare"
        ) {
          errors[key] = "Must be between 0 and 1.";
        } else {
          errors[key] = issue.message;
        }
      }
    }
  }

  if (Object.keys(errors).length > 0 || !result.success) {
    return { valid: false, errors };
  }

  return { valid: true, data: result.data, errors: {} };
}

export function validateDraftLines(drafts: readonly DraftWorkloadLine[]): {
  valid: boolean;
  data: IntakeWorkloadLine[];
  errorsByLineId: Record<string, FieldErrors>;
} {
  const errorsByLineId: Record<string, FieldErrors> = {};
  const data: IntakeWorkloadLine[] = [];
  let allValid = drafts.length > 0;

  for (const draft of drafts) {
    const res = validateDraftLine(draft);
    if (res.valid) {
      data.push(res.data);
    } else {
      allValid = false;
      errorsByLineId[draft.localId] = res.errors;
    }
  }

  return { valid: allValid, data, errorsByLineId };
}

export type StorageReader = Pick<Storage, "getItem">;
export type StorageWriter = Pick<Storage, "setItem">;

export function loadFormState(storage?: StorageReader): PersistedFormState {
  try {
    const target =
      storage ??
      (typeof window !== "undefined" ? window.localStorage : undefined);
    if (!target) {
      return createEmptyFormState();
    }

    const raw = target.getItem(FORM_STORAGE_KEY);
    if (!raw) {
      return createEmptyFormState();
    }

    const parsedJson: unknown = JSON.parse(raw);
    const validated = PersistedFormStateSchema.safeParse(parsedJson);
    if (!validated.success) {
      return createEmptyFormState();
    }

    return validated.data;
  } catch {
    return createEmptyFormState();
  }
}

export function saveFormState(
  state: PersistedFormState,
  storage?: StorageWriter,
): boolean {
  try {
    const target =
      storage ??
      (typeof window !== "undefined" ? window.localStorage : undefined);
    if (!target) {
      return false;
    }

    target.setItem(FORM_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

const SERVER_EMPTY_SNAPSHOT: PersistedFormState = createEmptyFormState();
let cachedClientSnapshot: PersistedFormState | null = null;
const storeListeners = new Set<() => void>();

export function getServerFormSnapshot(): PersistedFormState {
  return SERVER_EMPTY_SNAPSHOT;
}

export function getClientFormSnapshot(): PersistedFormState {
  if (cachedClientSnapshot === null) {
    cachedClientSnapshot = loadFormState();
  }
  return cachedClientSnapshot;
}

export function subscribeFormStore(listener: () => void): () => void {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

export function updateFormStore(
  updater: (prev: PersistedFormState) => PersistedFormState,
): void {
  const current = getClientFormSnapshot();
  const next = updater(current);
  cachedClientSnapshot = next;
  saveFormState(next);
  for (const listener of storeListeners) {
    listener();
  }
}
