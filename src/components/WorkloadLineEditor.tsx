"use client";

import type { QualityRequirement, TaskType } from "@/lib/cost/types";
import {
  defaultModelIdForProvider,
  modelsForProvider,
  type DraftWorkloadLine,
  type FieldErrors,
  type WorkloadFieldKey,
} from "@/lib/intake/form-state";
import type { InferredWorkloadField } from "@/lib/intake/schema";
import type { Provider } from "@/lib/pricing/types";

const PROVIDER_OPTIONS: readonly { value: Provider; label: string }[] = [
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "google", label: "Google (Gemini)" },
  { value: "mistral", label: "Mistral" },
  { value: "deepseek", label: "DeepSeek" },
  { value: "open-weight-hosted", label: "Open-weight (Together AI)" },
];

const TASK_TYPE_OPTIONS: readonly { value: TaskType; label: string }[] = [
  { value: "chat", label: "Chat" },
  {
    value: "classification_extraction",
    label: "Classification / Extraction",
  },
  { value: "summarisation", label: "Summarisation" },
  { value: "code_generation", label: "Code generation" },
  { value: "rag_qa", label: "RAG Q&A" },
  { value: "agentic", label: "Agentic" },
];

const QUALITY_OPTIONS: readonly { value: QualityRequirement; label: string }[] =
  [
    { value: "must_stay_frontier", label: "Must stay frontier" },
    { value: "good_enough", label: "Good enough (mid or better)" },
    { value: "cheapest_that_works", label: "Cheapest that works" },
  ];

interface WorkloadLineEditorProps {
  line: DraftWorkloadLine;
  index: number;
  canRemove: boolean;
  isReviewMode: boolean;
  errors: FieldErrors;
  onChange: (updated: DraftWorkloadLine) => void;
  onRemove: () => void;
}

const INPUT_CLASS =
  "mt-1.5 block w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition focus-visible:border-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

const ERROR_INPUT_CLASS =
  "mt-1.5 block w-full min-w-0 rounded-xl border border-red-600 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition focus-visible:border-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:border-red-500 dark:bg-zinc-950 dark:text-zinc-100";

function FieldLabel({
  htmlFor,
  label,
  inferred,
}: {
  htmlFor: string;
  label: string;
  inferred: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold tracking-wide text-slate-700 dark:text-zinc-300"
      >
        {label}
      </label>
      {inferred ? (
        <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-700/60 dark:bg-amber-900/40 dark:text-amber-200">
          Inferred
        </span>
      ) : null}
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} className="mt-1 text-xs font-medium text-red-700 dark:text-red-400">
      {message}
    </p>
  );
}

export function WorkloadLineEditor({
  line,
  index,
  canRemove,
  isReviewMode,
  errors,
  onChange,
  onRemove,
}: WorkloadLineEditorProps) {
  const providerModels = modelsForProvider(line.provider);
  const isFieldInferred = (field: InferredWorkloadField): boolean =>
    isReviewMode && line.inferred.includes(field);

  const updateField = <K extends WorkloadFieldKey>(
    key: K,
    value: DraftWorkloadLine[K],
  ) => {
    const nextInferred = line.inferred.filter((item) => item !== key);
    if (key === "provider") {
      const nextProvider = value as Provider;
      onChange({
        ...line,
        provider: nextProvider,
        modelId: defaultModelIdForProvider(nextProvider),
        inferred: nextInferred.filter((item) => item !== "modelId"),
      });
      return;
    }

    onChange({
      ...line,
      [key]: value,
      inferred: nextInferred,
    });
  };

  const idPrefix = `workload-${line.localId}`;
  const selectedModel = providerModels.find((m) => m.id === line.modelId);
  const providerLabel =
    PROVIDER_OPTIONS.find((p) => p.value === line.provider)?.label ??
    line.provider;

  return (
    <fieldset className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-950/40">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-zinc-800">
        <div className="flex flex-wrap items-center gap-2">
          <legend className="inline-flex items-center rounded-md bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
            Workload line {index + 1}
          </legend>
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            {providerLabel}
            {selectedModel ? ` · ${selectedModel.displayName}` : ""}
          </span>
        </div>
        {canRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Remove line
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="min-w-0">
          <FieldLabel
            htmlFor={`${idPrefix}-provider`}
            label="Provider"
            inferred={isFieldInferred("provider")}
          />
          <select
            id={`${idPrefix}-provider`}
            value={line.provider}
            onChange={(event) =>
              updateField("provider", event.target.value as Provider)
            }
            aria-invalid={Boolean(errors.provider)}
            aria-describedby={
              errors.provider ? `${idPrefix}-provider-error` : undefined
            }
            className={errors.provider ? ERROR_INPUT_CLASS : INPUT_CLASS}
          >
            {PROVIDER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError
            id={`${idPrefix}-provider-error`}
            message={errors.provider}
          />
        </div>

        <div className="min-w-0">
          <FieldLabel
            htmlFor={`${idPrefix}-model`}
            label="Model"
            inferred={isFieldInferred("modelId")}
          />
          <select
            id={`${idPrefix}-model`}
            value={line.modelId}
            onChange={(event) => updateField("modelId", event.target.value)}
            aria-invalid={Boolean(errors.modelId)}
            aria-describedby={
              errors.modelId ? `${idPrefix}-model-error` : undefined
            }
            className={errors.modelId ? ERROR_INPUT_CLASS : INPUT_CLASS}
          >
            {providerModels.map((model) => (
              <option key={model.id} value={model.id}>
                {model.displayName}
              </option>
            ))}
          </select>
          <FieldError
            id={`${idPrefix}-model-error`}
            message={errors.modelId}
          />
        </div>

        <div className="min-w-0">
          <FieldLabel
            htmlFor={`${idPrefix}-requests`}
            label="Requests per month"
            inferred={isFieldInferred("requestsPerMonth")}
          />
          <input
            id={`${idPrefix}-requests`}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            placeholder="e.g. 40000"
            value={line.requestsPerMonth}
            onChange={(event) =>
              updateField("requestsPerMonth", event.target.value)
            }
            aria-invalid={Boolean(errors.requestsPerMonth)}
            aria-describedby={
              errors.requestsPerMonth ? `${idPrefix}-requests-error` : undefined
            }
            className={
              errors.requestsPerMonth ? ERROR_INPUT_CLASS : INPUT_CLASS
            }
          />
          <FieldError
            id={`${idPrefix}-requests-error`}
            message={errors.requestsPerMonth}
          />
        </div>

        <div className="min-w-0">
          <FieldLabel
            htmlFor={`${idPrefix}-input-tokens`}
            label="Average input tokens"
            inferred={isFieldInferred("avgInputTokens")}
          />
          <input
            id={`${idPrefix}-input-tokens`}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            placeholder="e.g. 1200"
            value={line.avgInputTokens}
            onChange={(event) =>
              updateField("avgInputTokens", event.target.value)
            }
            aria-invalid={Boolean(errors.avgInputTokens)}
            aria-describedby={
              errors.avgInputTokens
                ? `${idPrefix}-input-tokens-error`
                : undefined
            }
            className={errors.avgInputTokens ? ERROR_INPUT_CLASS : INPUT_CLASS}
          />
          <FieldError
            id={`${idPrefix}-input-tokens-error`}
            message={errors.avgInputTokens}
          />
        </div>

        <div className="min-w-0">
          <FieldLabel
            htmlFor={`${idPrefix}-output-tokens`}
            label="Average output tokens"
            inferred={isFieldInferred("avgOutputTokens")}
          />
          <input
            id={`${idPrefix}-output-tokens`}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            placeholder="e.g. 250"
            value={line.avgOutputTokens}
            onChange={(event) =>
              updateField("avgOutputTokens", event.target.value)
            }
            aria-invalid={Boolean(errors.avgOutputTokens)}
            aria-describedby={
              errors.avgOutputTokens
                ? `${idPrefix}-output-tokens-error`
                : undefined
            }
            className={errors.avgOutputTokens ? ERROR_INPUT_CLASS : INPUT_CLASS}
          />
          <FieldError
            id={`${idPrefix}-output-tokens-error`}
            message={errors.avgOutputTokens}
          />
        </div>

        <div className="min-w-0">
          <FieldLabel
            htmlFor={`${idPrefix}-task-type`}
            label="Task type"
            inferred={isFieldInferred("taskType")}
          />
          <select
            id={`${idPrefix}-task-type`}
            value={line.taskType}
            onChange={(event) =>
              updateField("taskType", event.target.value as TaskType)
            }
            aria-invalid={Boolean(errors.taskType)}
            aria-describedby={
              errors.taskType ? `${idPrefix}-task-type-error` : undefined
            }
            className={errors.taskType ? ERROR_INPUT_CLASS : INPUT_CLASS}
          >
            {TASK_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError
            id={`${idPrefix}-task-type-error`}
            message={errors.taskType}
          />
        </div>

        <div className="min-w-0">
          <FieldLabel
            htmlFor={`${idPrefix}-quality`}
            label="Quality requirement"
            inferred={isFieldInferred("qualityRequirement")}
          />
          <select
            id={`${idPrefix}-quality`}
            value={line.qualityRequirement}
            onChange={(event) =>
              updateField(
                "qualityRequirement",
                event.target.value as QualityRequirement,
              )
            }
            aria-invalid={Boolean(errors.qualityRequirement)}
            aria-describedby={
              errors.qualityRequirement
                ? `${idPrefix}-quality-error`
                : undefined
            }
            className={
              errors.qualityRequirement ? ERROR_INPUT_CLASS : INPUT_CLASS
            }
          >
            {QUALITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <FieldError
            id={`${idPrefix}-quality-error`}
            message={errors.qualityRequirement}
          />
        </div>

        <div className="min-w-0">
          <FieldLabel
            htmlFor={`${idPrefix}-prefix-share`}
            label="Repeated prefix share (0 to 1)"
            inferred={isFieldInferred("repeatedPrefixShare")}
          />
          <input
            id={`${idPrefix}-prefix-share`}
            type="number"
            inputMode="decimal"
            min={0}
            max={1}
            step={0.05}
            value={line.repeatedPrefixShare}
            onChange={(event) =>
              updateField("repeatedPrefixShare", event.target.value)
            }
            aria-invalid={Boolean(errors.repeatedPrefixShare)}
            aria-describedby={
              errors.repeatedPrefixShare
                ? `${idPrefix}-prefix-share-error`
                : undefined
            }
            className={
              errors.repeatedPrefixShare ? ERROR_INPUT_CLASS : INPUT_CLASS
            }
          />
          <FieldError
            id={`${idPrefix}-prefix-share-error`}
            message={errors.repeatedPrefixShare}
          />
        </div>

        <div className="min-w-0">
          <FieldLabel
            htmlFor={`${idPrefix}-batch-share`}
            label="Batchable share (0 to 1)"
            inferred={isFieldInferred("batchableShare")}
          />
          <input
            id={`${idPrefix}-batch-share`}
            type="number"
            inputMode="decimal"
            min={0}
            max={1}
            step={0.05}
            value={line.batchableShare}
            onChange={(event) =>
              updateField("batchableShare", event.target.value)
            }
            aria-invalid={Boolean(errors.batchableShare)}
            aria-describedby={
              errors.batchableShare
                ? `${idPrefix}-batch-share-error`
                : undefined
            }
            className={errors.batchableShare ? ERROR_INPUT_CLASS : INPUT_CLASS}
          />
          <FieldError
            id={`${idPrefix}-batch-share-error`}
            message={errors.batchableShare}
          />
        </div>
      </div>
    </fieldset>
  );
}
