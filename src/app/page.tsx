"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { ResultsView } from "@/components/ResultsView";
import { WorkloadLineEditor } from "@/components/WorkloadLineEditor";
import {
  summariseWorkloadResults,
  type WorkloadResultsSummary,
} from "@/lib/cost/results";
import {
  createEmptyFormState,
  createEmptyLine,
  getClientFormSnapshot,
  getServerFormSnapshot,
  intakeLineToDraft,
  subscribeFormStore,
  updateFormStore,
  validateDraftLine,
  validateDraftLines,
  type DraftWorkloadLine,
  type FieldErrors,
} from "@/lib/intake/form-state";
import {
  INTAKE_MAX_TEXT_LENGTH,
  type IntakeResponse,
} from "@/lib/intake/schema";

const EXAMPLE_DESCRIPTION =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

function nextLocalLineId(lines: readonly DraftWorkloadLine[]): string {
  let maxNumber = lines.length;
  for (const line of lines) {
    const match = /^line-(\d+)$/.exec(line.localId);
    if (match) {
      const value = Number(match[1]);
      if (value > maxNumber) {
        maxNumber = value;
      }
    }
  }
  return `line-${maxNumber + 1}`;
}

export default function HomePage() {
  const formState = useSyncExternalStore(
    subscribeFormStore,
    getClientFormSnapshot,
    getServerFormSnapshot,
  );
  const { description, lines, sourceMode } = formState;

  const [isManualOpen, setIsManualOpen] = useState<boolean>(true);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [intakeMessage, setIntakeMessage] = useState<{
    kind: "error" | "info" | "success";
    text: string;
  } | null>(null);
  const [errorsByLineId, setErrorsByLineId] = useState<
    Record<string, FieldErrors>
  >({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [resultsSummary, setResultsSummary] =
    useState<WorkloadResultsSummary | null>(null);

  const handleUseExample = () => {
    updateFormStore((prev) => ({ ...prev, description: EXAMPLE_DESCRIPTION }));
    setIntakeMessage(null);
  };

  const handleFillFromDescription = async () => {
    const trimmed = description.trim();
    if (trimmed.length === 0) {
      setIntakeMessage({
        kind: "error",
        text: "Enter a short workload description first, or fill in the manual form below.",
      });
      setIsManualOpen(true);
      return;
    }

    if (description.length > INTAKE_MAX_TEXT_LENGTH) {
      setIntakeMessage({
        kind: "error",
        text: `Description must be ${INTAKE_MAX_TEXT_LENGTH} characters or fewer.`,
      });
      return;
    }

    setIsParsing(true);
    setIntakeMessage(null);
    setValidationError(null);

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: description }),
      });

      const data = (await response.json()) as IntakeResponse;
      if (!data.ok) {
        const message =
          data.reason === "budget_exhausted"
            ? "Today's $5 AI intake budget has been reached. Please fill in the manual form below."
            : data.reason;
        setIntakeMessage({ kind: "error", text: message });
        updateFormStore((prev) => ({ ...prev, sourceMode: "manual" }));
        setIsManualOpen(true);
        return;
      }

      const extractedDrafts = data.lines.map((item, idx) =>
        intakeLineToDraft(item, idx),
      );
      updateFormStore((prev) => ({
        ...prev,
        lines: extractedDrafts,
        sourceMode: "ai_review",
      }));
      setIsManualOpen(true);
      setErrorsByLineId({});
      setResultsSummary(null);
      setIntakeMessage({
        kind: "success",
        text: `Extracted ${extractedDrafts.length} workload ${
          extractedDrafts.length === 1 ? "line" : "lines"
        }. Review the fields below — anything marked "Inferred" was estimated by the model.`,
      });
    } catch {
      setIntakeMessage({
        kind: "error",
        text: "Could not reach the intake service. Please use the manual form below.",
      });
      updateFormStore((prev) => ({ ...prev, sourceMode: "manual" }));
      setIsManualOpen(true);
    } finally {
      setIsParsing(false);
    }
  };

  const handleLineChange = (index: number, updated: DraftWorkloadLine) => {
    updateFormStore((prev) => ({
      ...prev,
      lines: prev.lines.map((item, idx) => (idx === index ? updated : item)),
    }));
    setValidationError(null);

    if (errorsByLineId[updated.localId]) {
      const check = validateDraftLine(updated);
      setErrorsByLineId((prev) => ({
        ...prev,
        [updated.localId]: check.errors,
      }));
    }
  };

  const handleAddLine = () => {
    updateFormStore((prev) => ({
      ...prev,
      lines: [...prev.lines, createEmptyLine(nextLocalLineId(prev.lines))],
      sourceMode: prev.sourceMode === "empty" ? "manual" : prev.sourceMode,
    }));
    setIsManualOpen(true);
    setValidationError(null);
  };

  const handleRemoveLine = (localId: string) => {
    updateFormStore((prev) => ({
      ...prev,
      lines: prev.lines.filter((item) => item.localId !== localId),
    }));
    setErrorsByLineId((prev) => {
      const next = { ...prev };
      delete next[localId];
      return next;
    });
    setValidationError(null);
  };

  const handleReset = () => {
    updateFormStore(() => createEmptyFormState());
    setErrorsByLineId({});
    setIntakeMessage(null);
    setValidationError(null);
    setResultsSummary(null);
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateDraftLines(lines);
    setErrorsByLineId(validation.errorsByLineId);

    if (!validation.valid) {
      setValidationError(
        "Please fix the highlighted fields before calculating savings.",
      );
      return;
    }

    setValidationError(null);
    const summary = summariseWorkloadResults(validation.data);
    setResultsSummary(summary);
  };

  const isReviewMode = sourceMode === "ai_review";

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            LLM Cost Optimizer
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400 sm:text-base">
            Describe your LLM workloads in plain English or enter them directly
            below. All pricing and savings math runs deterministically in
            TypeScript.
          </p>
        </header>

        {resultsSummary ? (
          <ResultsView
            summary={resultsSummary}
            onEditInputs={() => setResultsSummary(null)}
          />
        ) : (
          <>
            <section
              aria-labelledby="intake-heading"
              className="mb-8 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="intake-heading" className="text-lg font-semibold">
                  1. Describe your workload (optional)
                </h2>
                <button
                  type="button"
                  onClick={handleUseExample}
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  Use example
                </button>
              </div>

              <div className="mt-3">
                <label
                  htmlFor="plain-english-input"
                  className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Plain-English workload description
                </label>
                <textarea
                  id="plain-english-input"
                  rows={4}
                  maxLength={INTAKE_MAX_TEXT_LENGTH}
                  placeholder={EXAMPLE_DESCRIPTION}
                  value={description}
                  onChange={(event) => {
                    const value = event.target.value;
                    updateFormStore((prev) => ({
                      ...prev,
                      description: value,
                    }));
                    if (intakeMessage) {
                      setIntakeMessage(null);
                    }
                  }}
                  aria-describedby="plain-english-help"
                  className="mt-1.5 block w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 shadow-xs transition focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <div
                  id="plain-english-help"
                  className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400"
                >
                  <span>
                    Include model/provider, monthly requests, token sizes, and
                    whether prompts repeat or run in batch.
                  </span>
                  <span>
                    {description.length} / {INTAKE_MAX_TEXT_LENGTH}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleFillFromDescription}
                  disabled={isParsing}
                  className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  {isParsing ? "Parsing workload..." : "Fill from description"}
                </button>
                {!isManualOpen ? (
                  <button
                    type="button"
                    onClick={() => setIsManualOpen(true)}
                    className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                  >
                    Open manual form
                  </button>
                ) : null}
              </div>

              {intakeMessage ? (
                <div
                  role={intakeMessage.kind === "error" ? "alert" : "status"}
                  className={
                    intakeMessage.kind === "error"
                      ? "mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
                      : "mt-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                  }
                >
                  {intakeMessage.text}
                </div>
              ) : null}
            </section>

            {isManualOpen ? (
              <section
                aria-labelledby="workload-form-heading"
                className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2
                      id="workload-form-heading"
                      className="text-lg font-semibold"
                    >
                      {isReviewMode
                        ? "2. Review & edit extracted workload lines"
                        : "2. Manual workload form"}
                    </h2>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                      {isReviewMode
                        ? 'Verify every extracted value before calculating savings. Fields labeled "Inferred" were guessed from context.'
                        : "Enter or edit your workload lines directly. Works without AI intake."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    Reset form
                  </button>
                </div>

                <form
                  onSubmit={handleFormSubmit}
                  noValidate
                  className="space-y-4"
                >
                  {lines.map((line, index) => (
                    <WorkloadLineEditor
                      key={line.localId}
                      line={line}
                      index={index}
                      canRemove={lines.length > 1}
                      isReviewMode={isReviewMode}
                      errors={errorsByLineId[line.localId] ?? {}}
                      onChange={(updated) => handleLineChange(index, updated)}
                      onRemove={() => handleRemoveLine(line.localId)}
                    />
                  ))}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleAddLine}
                      className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                    >
                      + Add workload line
                    </button>

                    <button
                      type="submit"
                      className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    >
                      Calculate savings
                    </button>
                  </div>

                  {validationError ? (
                    <p
                      role="alert"
                      className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
                    >
                      {validationError}
                    </p>
                  ) : null}
                </form>
              </section>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
