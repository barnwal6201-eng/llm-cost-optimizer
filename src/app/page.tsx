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
    <div className="relative min-h-screen overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-indigo-50/90 via-emerald-50/40 to-transparent dark:from-indigo-950/30 dark:via-emerald-950/10"
      />
      <main className="relative mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800 dark:border-indigo-800/70 dark:bg-indigo-950/60 dark:text-indigo-200">
              Meterline Cost Engine
            </span>
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              Deterministic math &middot; Verified list pricing
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-zinc-50">
            LLM Cost Optimizer
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-zinc-400">
            See how much you can save on LLM API bills by switching models,
            enabling prompt caching, batching, routing, and committed capacity.
          </p>
        </header>

        {resultsSummary ? (
          <ResultsView
            summary={resultsSummary}
            onEditInputs={() => setResultsSummary(null)}
          />
        ) : (
          <div className="space-y-6">
            <section
              aria-labelledby="intake-heading"
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    1
                  </span>
                  <h2
                    id="intake-heading"
                    className="text-base font-semibold text-slate-900 sm:text-lg dark:text-zinc-50"
                  >
                    Describe your workload{" "}
                    <span className="font-normal text-slate-500 dark:text-zinc-400">
                      (optional AI intake)
                    </span>
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleUseExample}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  Use example
                </button>
              </div>

              <div className="mt-4">
                <label
                  htmlFor="plain-english-input"
                  className="block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-zinc-300"
                >
                  Plain-English workload description
                </label>
                <textarea
                  id="plain-english-input"
                  rows={3}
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
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs transition focus-visible:border-indigo-600 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <div
                  id="plain-english-help"
                  className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400"
                >
                  <span>
                    Include model/provider, monthly requests, token sizes, and
                    whether prompts repeat or run in batch.
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {description.length} / {INTAKE_MAX_TEXT_LENGTH}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleFillFromDescription}
                  disabled={isParsing}
                  className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  {isParsing ? "Parsing workload..." : "Fill from description"}
                </button>
                {!isManualOpen ? (
                  <button
                    type="button"
                    onClick={() => setIsManualOpen(true)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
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
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      2
                    </span>
                    <div>
                      <h2
                        id="workload-form-heading"
                        className="text-base font-semibold text-slate-900 sm:text-lg dark:text-zinc-50"
                      >
                        {isReviewMode
                          ? "Review & edit extracted workload lines"
                          : "Configure your workload lines"}
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-600 dark:text-zinc-400">
                        {isReviewMode
                          ? 'Verify every extracted value before calculating savings. Fields labeled "Inferred" were estimated from context.'
                          : "Enter or adjust your workload traffic directly. Works completely offline from AI intake."}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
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

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={handleAddLine}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-xs transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                    >
                      + Add workload line
                    </button>

                    <button
                      type="submit"
                      className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                    >
                      Calculate savings &rarr;
                    </button>
                  </div>

                  {validationError ? (
                    <p
                      role="alert"
                      className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
                    >
                      {validationError}
                    </p>
                  ) : null}
                </form>
              </section>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
