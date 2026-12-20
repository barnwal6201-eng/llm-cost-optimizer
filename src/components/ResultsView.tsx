"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { LeverSavingsChart } from "@/components/LeverSavingsChart";
import {
  ASSUMED_COMMITTED_CAPACITY_DISCOUNT,
  DEFAULT_ROUTING_EASY_SHARE,
  formatWholeDollars,
} from "@/lib/cost/engine";
import type { WorkloadResultsSummary } from "@/lib/cost/results";
import type { LeverName, QualityRequirement } from "@/lib/cost/types";
import { buildReportPayload } from "@/lib/reports/schema";

interface ResultsViewProps {
  summary: WorkloadResultsSummary;
  onEditInputs?: () => void;
  savedReportId?: string;
}

interface ReportApiResponse {
  ok: boolean;
  id?: string;
  reason?: string;
}

interface LeadApiResponse {
  ok: boolean;
  reason?: string;
}

const LEVER_STEP_LABELS: Record<LeverName, string> = {
  model_downgrade: "1. Downgrade",
  prompt_caching: "2. Caching",
  batch: "3. Batch",
  routing: "4. Routing",
  committed_capacity: "5. Committed",
};

const QUALITY_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough",
  cheapest_that_works: "Cheapest that works",
};

function formatTokenPrice(pricePerMTok: number): string {
  if (pricePerMTok < 1) {
    return `$${Number(pricePerMTok.toFixed(4))}`;
  }
  return `$${pricePerMTok.toFixed(2)}`;
}

function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPercent(numerator: number, denominator: number): number {
  if (denominator <= 0 || numerator <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((numerator / denominator) * 100));
}

function toPlainSaveReportError(reason?: string): string {
  const defaultMessage = "Could not save this report right now. Please try again.";
  if (!reason) {
    return defaultMessage;
  }
  const technicalPattern =
    /unrecognized|invalid input|expected |received |invalid_type|too_small|too_big|provider|inferred/i;
  if (technicalPattern.test(reason)) {
    return defaultMessage;
  }
  return reason;
}

export function ResultsView({
  summary,
  onEditInputs,
  savedReportId,
}: ResultsViewProps) {
  const [alertEmail, setAlertEmail] = useState("");
  const [reportId, setReportId] = useState<string | null>(
    savedReportId ?? null,
  );
  const [isSavingReport, setIsSavingReport] = useState(false);
  const [saveReportError, setSaveReportError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [leadEmail, setLeadEmail] = useState("");
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);
  const [leadFeedback, setLeadFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const leadSectionRef = useRef<HTMLElement | null>(null);
  const leadEmailInputRef = useRef<HTMLInputElement | null>(null);

  const isSharedReport = Boolean(savedReportId);
  const routingPct = Math.round(DEFAULT_ROUTING_EASY_SHARE * 100);
  const committedPct = Math.round(ASSUMED_COMMITTED_CAPACITY_DISCOUNT * 100);
  const totalReductionPct = formatPercent(
    summary.monthlySavings,
    summary.currentMonthlySpend,
  );
  const remainingSpendPct =
    summary.currentMonthlySpend > 0
      ? Math.max(
          0,
          Math.min(
            100,
            (summary.optimisedMonthlySpend / summary.currentMonthlySpend) * 100,
          ),
        )
      : 100;

  const reportPath = !isSharedReport && reportId ? `/r/${reportId}` : null;
  const getFullShareUrl = (): string | null => {
    if (!reportPath) {
      return null;
    }
    if (typeof window !== "undefined") {
      return `${window.location.origin}${reportPath}`;
    }
    return reportPath;
  };

  const handleSaveReport = async () => {
    setIsSavingReport(true);
    setSaveReportError(null);
    setCopiedLink(false);

    try {
      const payload = buildReportPayload(summary);
      const response = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as ReportApiResponse;
      if (!response.ok || !data.ok || !data.id) {
        setSaveReportError(toPlainSaveReportError(data.reason));
        return;
      }
      setReportId(data.id);
    } catch {
      setSaveReportError("Could not reach the report service. Please try again.");
    } finally {
      setIsSavingReport(false);
    }
  };

  const handleCopyLink = async () => {
    const shareUrl = getFullShareUrl();
    if (!shareUrl || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleMeterlineCtaClick = () => {
    leadSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    leadEmailInputRef.current?.focus();
  };

  const handleLeadSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmittingLead(true);
    setLeadFeedback(null);

    try {
      const response = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: leadEmail,
          ...(reportId ? { reportId } : {}),
        }),
      });
      const data = (await response.json()) as LeadApiResponse;
      if (!data.ok) {
        setLeadFeedback({
          kind: "error",
          text: data.reason ?? "Could not save your email. Please try again.",
        });
        return;
      }
      setLeadFeedback({
        kind: "success",
        text: "Saved! We have recorded your email for this report.",
      });
    } catch {
      setLeadFeedback({
        kind: "error",
        text: "Could not reach the email signup service. Please try again.",
      });
    } finally {
      setIsSubmittingLead(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {onEditInputs ? (
          <button
            type="button"
            onClick={onEditInputs}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-xs transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <span aria-hidden="true">&larr;</span>
            Edit workload inputs
          </button>
        ) : (
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-xs transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <span aria-hidden="true">&larr;</span>
            Calculate your own savings
          </Link>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            {summary.lineEntries.length} workload{" "}
            {summary.lineEntries.length === 1 ? "line" : "lines"}
          </span>
          {isSharedReport ? (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300">
              Saved snapshot
            </span>
          ) : (
            <button
              type="button"
              onClick={handleSaveReport}
              disabled={isSavingReport}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {isSavingReport
                ? "Saving..."
                : reportId
                  ? "Report saved"
                  : "Save this report"}
            </button>
          )}
        </div>
      </div>

      {reportPath ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-950 shadow-xs dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-100"
        >
          <div className="min-w-0">
            <span className="font-semibold">Shareable report link: </span>
            <Link
              href={reportPath}
              className="font-mono text-xs underline break-all sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              {getFullShareUrl() ?? reportPath}
            </Link>
          </div>
          <button
            type="button"
            onClick={handleCopyLink}
            className="shrink-0 rounded-lg border border-emerald-700/40 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 shadow-xs transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 dark:border-emerald-600 dark:bg-zinc-900 dark:text-emerald-200 dark:hover:bg-emerald-950"
          >
            {copiedLink ? "Copied!" : "Copy link"}
          </button>
        </div>
      ) : null}

      {saveReportError ? (
        <p
          role="alert"
          className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
        >
          {saveReportError}
        </p>
      ) : null}

      {/* Screenshot-friendly executive hero summary */}
      <section
        aria-labelledby="headline-summary-heading"
        className="relative overflow-hidden rounded-3xl bg-slate-900 p-6 text-white shadow-lg sm:p-8 dark:bg-zinc-900 dark:ring-1 dark:ring-white/10"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl"
        />

        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-emerald-400 uppercase">
              Deterministic Optimization Report
            </p>
            <h2
              id="headline-summary-heading"
              className="mt-1 text-lg font-semibold text-white sm:text-xl"
            >
              Projected LLM spend summary
            </h2>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3.5 py-1.5 text-sm font-semibold tabular-nums text-emerald-300 ring-1 ring-emerald-400/30">
            {totalReductionPct > 0
              ? `-${totalReductionPct}% monthly spend`
              : "Already optimal"}
          </span>
        </div>

        <div className="relative mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs sm:p-5">
            <p className="text-xs font-medium tracking-wide text-slate-300 uppercase">
              Current monthly spend
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums text-white sm:text-4xl">
              {formatWholeDollars(summary.currentMonthlySpend)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              per month at list rates
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs sm:p-5">
            <p className="text-xs font-medium tracking-wide text-slate-300 uppercase">
              Optimised monthly spend
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums text-white sm:text-4xl">
              {formatWholeDollars(summary.optimisedMonthlySpend)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              per month after all 5 levers
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 sm:p-5">
            <p className="text-xs font-semibold tracking-wide text-emerald-300 uppercase">
              Annual savings
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums text-emerald-300 sm:text-4xl">
              {formatWholeDollars(summary.annualSavings)}
            </p>
            <p className="mt-1 text-xs font-medium tabular-nums text-emerald-200">
              {formatWholeDollars(summary.monthlySavings)}/month saved
            </p>
          </div>
        </div>

        {/* Visual before vs after spend proportion bar */}
        {summary.currentMonthlySpend > 0 ? (
          <div className="relative mt-6 rounded-2xl border border-white/10 bg-black/25 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span>Optimised spend vs. monthly reduction</span>
              <span className="flex flex-wrap items-center gap-3 font-medium tabular-nums text-white">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-white"
                  />
                  {formatWholeDollars(summary.optimisedMonthlySpend)} remaining
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-emerald-400"
                  />
                  {formatWholeDollars(summary.monthlySavings)} saved
                </span>
              </span>
            </div>
            <div
              aria-hidden="true"
              className="mt-2.5 flex h-3 w-full overflow-hidden rounded-full bg-emerald-500/30"
            >
              <div
                style={{ width: `${remainingSpendPct}%` }}
                className="bg-white transition-all"
              />
            </div>
          </div>
        ) : null}
      </section>

      {/* Honest-savings / Meterline CTA section */}
      {summary.outcome.kind === "meterline_cta" ? (
        <section
          aria-labelledby="meterline-cta-heading"
          className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-emerald-50 p-5 shadow-xs sm:p-6 dark:border-indigo-800/70 dark:from-indigo-950/50 dark:via-zinc-900 dark:to-emerald-950/40"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200">
                High-impact workload (&gt; $12k/yr)
              </span>
              <h2
                id="meterline-cta-heading"
                className="mt-2 text-lg font-bold text-slate-900 dark:text-zinc-50"
              >
                {summary.outcome.title}
              </h2>
              <p className="mt-1 text-sm text-slate-700 dark:text-zinc-300">
                {summary.outcome.description}
              </p>
            </div>
            {isSharedReport ? (
              <Link
                href="/"
                className="shrink-0 rounded-xl bg-indigo-600 px-5 py-3 text-center text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
              >
                Model your own workload &rarr;
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleMeterlineCtaClick}
                className="shrink-0 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
              >
                Capture more with Meterline &rarr;
              </button>
            )}
          </div>
        </section>
      ) : null}

      {summary.outcome.kind === "honest_small_or_efficient" ? (
        <section
          aria-labelledby="honest-savings-heading"
          className="rounded-2xl border border-amber-300/80 bg-amber-50/80 p-5 shadow-xs sm:p-6 dark:border-amber-800/80 dark:bg-amber-950/30"
        >
          <h2
            id="honest-savings-heading"
            className="text-lg font-bold text-amber-950 dark:text-amber-100"
          >
            {summary.outcome.title}
          </h2>
          <p className="mt-1 text-sm text-amber-900 dark:text-amber-200">
            {summary.outcome.description}
          </p>

          {!isSharedReport ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-white p-4 dark:border-amber-900/60 dark:bg-zinc-900">
              <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Tell me when prices drop for my stack
              </p>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="price-drop-email"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Work email
                  </label>
                  <input
                    id="price-drop-email"
                    type="email"
                    value={alertEmail}
                    onChange={(event) => setAlertEmail(event.target.value)}
                    placeholder="you@company.com"
                    className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:border-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                {/* Price-drop alert signup is built in a later step. */}
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Signup will be enabled in a later step"
                  className="cursor-not-allowed rounded-xl bg-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 dark:bg-zinc-800 dark:text-zinc-400"
                >
                  Notify me
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Lever contribution SVG chart + accessible text list */}
      <LeverSavingsChart
        leverTotals={summary.leverTotals}
        monthlySavings={summary.monthlySavings}
      />

      {/* Per-line breakdown, sequential steps waterfall, and top 3 model options */}
      <section aria-labelledby="per-line-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="per-line-heading"
            className="text-lg font-semibold tracking-tight text-slate-900 dark:text-zinc-50"
          >
            Per-workload breakdown &amp; top 3 model options
          </h2>
          <span className="text-xs text-slate-500 dark:text-zinc-400">
            Sequential waterfall avoids double counting
          </span>
        </div>

        {summary.lineEntries.map(({ report, topOptions }, index) => {
          const lineSavingsPct = formatPercent(
            report.totalSavings,
            report.baselineMonthlyCost,
          );

          return (
            <article
              key={`${report.line.modelId}-${index}`}
              className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {/* Workload header + metadata pills */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-zinc-800">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
                      Line {index + 1}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {report.line.taskType.replace(/_/g, " ")}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {QUALITY_LABELS[report.line.qualityRequirement]}
                    </span>
                    {report.honestSmallSavings ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                        Honest small savings
                      </span>
                    ) : null}
                  </div>

                  <p className="text-xs text-slate-500 tabular-nums dark:text-zinc-400">
                    {formatCompactNumber(report.line.requestsPerMonth)} req/mo
                    &middot; {formatCompactNumber(report.line.avgInputTokens)} in
                    / {formatCompactNumber(report.line.avgOutputTokens)} out tok
                    &middot; {Math.round(report.line.repeatedPrefixShare * 100)}%
                    repeated prefix &middot;{" "}
                    {Math.round(report.line.batchableShare * 100)}% batchable
                  </p>
                </div>

                <div className="shrink-0 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-right dark:border-emerald-900/60 dark:bg-emerald-950/40">
                  <p className="text-[11px] font-semibold tracking-wide text-emerald-800 uppercase dark:text-emerald-300">
                    Monthly savings
                  </p>
                  <p className="text-lg font-bold tabular-nums text-emerald-900 dark:text-emerald-200">
                    {formatWholeDollars(report.totalSavings)}/mo
                    {lineSavingsPct > 0 ? (
                      <span className="ml-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        (-{lineSavingsPct}%)
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>

              {/* Current vs Recommended transition strip */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                  <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                    Current baseline
                  </p>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                      {report.currentModel.displayName}
                    </span>
                    <span className="text-base font-bold tabular-nums text-slate-700 dark:text-zinc-300">
                      {formatWholeDollars(report.baselineMonthlyCost)}/mo
                    </span>
                  </div>
                </div>

                <div
                  aria-hidden="true"
                  className="hidden h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-sm font-bold text-slate-500 sm:flex dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                >
                  &rarr;
                </div>

                <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-3.5 dark:border-emerald-800/70 dark:bg-emerald-950/30">
                  <p className="text-[11px] font-semibold tracking-wide text-emerald-800 uppercase dark:text-emerald-300">
                    Recommended optimised stack
                  </p>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="text-base font-bold text-slate-900 dark:text-zinc-50">
                      {report.recommendedModel.displayName}
                    </span>
                    <span className="text-base font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
                      {formatWholeDollars(report.finalMonthlyCost)}/mo
                    </span>
                  </div>
                </div>
              </div>

              <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 dark:bg-zinc-950/60 dark:text-zinc-300">
                {report.reason}
              </p>

              {/* Sequential 5-step cost waterfall */}
              <div className="mt-4">
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                  Step-by-step cost waterfall
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {report.steps.map((step) => (
                    <div
                      key={step.lever}
                      title={step.detail}
                      className={
                        step.applied && step.savings > 0
                          ? "rounded-xl border border-emerald-200 bg-emerald-50/50 p-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/20"
                          : "rounded-xl border border-slate-200/80 bg-slate-50/50 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/40"
                      }
                    >
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                        {LEVER_STEP_LABELS[step.lever]}
                      </p>
                      <p className="mt-1 text-sm font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                        {formatWholeDollars(step.costAfter)}
                      </p>
                      <p
                        className={
                          step.savings > 0
                            ? "text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300"
                            : "text-[11px] tabular-nums text-slate-500 dark:text-zinc-500"
                        }
                      >
                        {step.savings > 0
                          ? `-${formatWholeDollars(step.savings)}/mo`
                          : step.savings < 0
                            ? `+${formatWholeDollars(Math.abs(step.savings))}/mo`
                            : "No change"}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top 3 eligible model options */}
              <div className="mt-5">
                <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-zinc-400">
                  Top 3 eligible model options (list rates before discounts)
                </h4>
                <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {topOptions.map((option) => (
                    <div
                      key={option.model.id}
                      className={
                        option.isRecommended
                          ? "flex flex-col justify-between rounded-xl border border-indigo-400 bg-indigo-50/40 p-3.5 ring-1 ring-indigo-400/30 dark:border-indigo-500/70 dark:bg-indigo-950/20"
                          : "flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                      }
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                            {option.model.displayName}
                          </span>
                          <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-800 dark:bg-zinc-800 dark:text-zinc-200">
                            {option.qualityTier}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {option.isRecommended ? (
                            <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                              Recommended
                            </span>
                          ) : null}
                          {option.isCurrent ? (
                            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                              Current
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-2 text-xs tabular-nums text-slate-600 dark:text-zinc-400">
                          Input {formatTokenPrice(option.inputPerMTok)} / Output{" "}
                          {formatTokenPrice(option.outputPerMTok)} per 1M
                        </p>
                      </div>

                      <div className="mt-3 border-t border-slate-200/80 pt-2.5 dark:border-zinc-800">
                        <p className="text-xs font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                          List cost: {formatWholeDollars(option.monthlyCost)}/mo
                        </p>
                        <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
                          {option.tradeOff}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Email lead capture form below the results (interactive results only) */}
      {!isSharedReport ? (
        <section
          id="lead-email-section"
          ref={leadSectionRef}
          aria-labelledby="lead-email-heading"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="lead-email-heading"
                className="text-base font-semibold text-slate-900 sm:text-lg dark:text-zinc-50"
              >
                Get this report by email
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                Leave your work email to save this analysis and follow up on
                capturing savings.
              </p>
            </div>
            {!reportId ? (
              <button
                type="button"
                onClick={handleSaveReport}
                disabled={isSavingReport}
                className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                {isSavingReport ? "Saving link..." : "Generate shareable link"}
              </button>
            ) : null}
          </div>

          <form
            onSubmit={handleLeadSubmit}
            className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1">
              <label
                htmlFor="lead-email-input"
                className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
              >
                Work email
              </label>
              <input
                id="lead-email-input"
                ref={leadEmailInputRef}
                type="email"
                required
                maxLength={254}
                value={leadEmail}
                onChange={(event) => setLeadEmail(event.target.value)}
                placeholder="you@company.com"
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs focus-visible:border-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmittingLead}
              className="shrink-0 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            >
              {isSubmittingLead ? "Sending..." : "Get this report by email"}
            </button>
          </form>

          {leadFeedback ? (
            <p
              role={leadFeedback.kind === "error" ? "alert" : "status"}
              className={
                leadFeedback.kind === "error"
                  ? "mt-3 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
                  : "mt-3 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              }
            >
              {leadFeedback.text}
            </p>
          ) : null}
        </section>
      ) : null}

      {/* Assumptions */}
      <section
        aria-labelledby="assumptions-heading"
        className="rounded-2xl border border-slate-200/80 bg-slate-100/70 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900/50"
      >
        <h2
          id="assumptions-heading"
          className="text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-zinc-300"
        >
          Assumptions &amp; pricing basis
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 text-xs text-slate-600 sm:grid-cols-3 dark:text-zinc-400">
          <div className="rounded-xl border border-slate-200/70 bg-white/80 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
            <p className="font-semibold text-slate-800 dark:text-zinc-200">
              Routing easy share
            </p>
            <p className="mt-1">
              Assumes {routingPct}% of requests on non-frontier workloads can
              route to the cheapest small-tier model (disabled for &ldquo;Must
              stay frontier&rdquo;).
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/70 bg-white/80 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
            <p className="font-semibold text-slate-800 dark:text-zinc-200">
              Committed capacity discount
            </p>
            <p className="mt-1">
              Assumes a flat {committedPct}% commitment discount applied last on
              remaining net spend.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/70 bg-white/80 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
            <p className="font-semibold text-slate-800 dark:text-zinc-200">
              Pricing snapshot
            </p>
            <p className="mt-1">
              Uses verified standard global list rates from{" "}
              <code className="font-mono">PRICING_SOURCES.md</code>; ignores
              cache write surcharges and storage fees.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
