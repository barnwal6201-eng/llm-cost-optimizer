"use client";

import { useState } from "react";
import { LeverSavingsChart } from "@/components/LeverSavingsChart";
import {
  ASSUMED_COMMITTED_CAPACITY_DISCOUNT,
  DEFAULT_ROUTING_EASY_SHARE,
  formatWholeDollars,
} from "@/lib/cost/engine";
import type { WorkloadResultsSummary } from "@/lib/cost/results";

interface ResultsViewProps {
  summary: WorkloadResultsSummary;
  onEditInputs: () => void;
}

function formatTokenPrice(pricePerMTok: number): string {
  if (pricePerMTok < 1) {
    return `$${Number(pricePerMTok.toFixed(4))}`;
  }
  return `$${pricePerMTok.toFixed(2)}`;
}

export function ResultsView({ summary, onEditInputs }: ResultsViewProps) {
  const [alertEmail, setAlertEmail] = useState("");
  const [ctaClickedNote, setCtaClickedNote] = useState(false);

  const routingPct = Math.round(DEFAULT_ROUTING_EASY_SHARE * 100);
  const committedPct = Math.round(ASSUMED_COMMITTED_CAPACITY_DISCOUNT * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onEditInputs}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          <span aria-hidden="true">&larr;</span>
          Edit workload inputs
        </button>
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {summary.lineEntries.length} workload{" "}
          {summary.lineEntries.length === 1 ? "line" : "lines"} analysed
        </span>
      </div>

      {/* Screenshot-friendly headline summary */}
      <section
        aria-labelledby="headline-summary-heading"
        className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs sm:p-8 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2
          id="headline-summary-heading"
          className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400"
        >
          Projected LLM spend summary
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              Current monthly spend
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
              {formatWholeDollars(summary.currentMonthlySpend)}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              per month at current list rates
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              Optimised monthly spend
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
              {formatWholeDollars(summary.optimisedMonthlySpend)}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              per month after all levers
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
            <p className="text-sm font-medium text-emerald-900 dark:text-emerald-300">
              Annual savings
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-emerald-900 sm:text-4xl dark:text-emerald-200">
              {formatWholeDollars(summary.annualSavings)}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-800 dark:text-emerald-300">
              {formatWholeDollars(summary.monthlySavings)}/month saved
            </p>
          </div>
        </div>
      </section>

      {/* Honest-savings / Meterline CTA section */}
      {summary.outcome.kind === "meterline_cta" ? (
        <section
          aria-labelledby="meterline-cta-heading"
          className="rounded-2xl border border-blue-300 bg-blue-50 p-5 shadow-xs sm:p-6 dark:border-blue-800 dark:bg-blue-950/40"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <h2
                id="meterline-cta-heading"
                className="text-lg font-bold text-blue-950 dark:text-blue-100"
              >
                {summary.outcome.title}
              </h2>
              <p className="mt-1 text-sm text-blue-900 dark:text-blue-200">
                {summary.outcome.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCtaClickedNote(true)}
              className="shrink-0 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              Capture more with Meterline
            </button>
          </div>
          {ctaClickedNote ? (
            <p
              role="status"
              className="mt-3 text-xs font-medium text-blue-900 dark:text-blue-200"
            >
              Meterline onboarding integration will be connected next.
            </p>
          ) : null}
        </section>
      ) : null}

      {summary.outcome.kind === "honest_small_or_efficient" ? (
        <section
          aria-labelledby="honest-savings-heading"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-5 shadow-xs sm:p-6 dark:border-amber-800 dark:bg-amber-950/40"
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

          <div className="mt-4 rounded-xl border border-amber-200 bg-white p-4 dark:border-amber-900/60 dark:bg-zinc-900">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Tell me when prices drop for my stack
            </p>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="price-drop-email"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Work email
                </label>
                <input
                  id="price-drop-email"
                  type="email"
                  value={alertEmail}
                  onChange={(event) => setAlertEmail(event.target.value)}
                  placeholder="you@company.com"
                  className="mt-1 block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              {/* Price-drop alert signup is built in a later step. */}
              <button
                type="button"
                disabled
                aria-disabled="true"
                title="Signup will be enabled in a later step"
                className="cursor-not-allowed rounded-lg bg-zinc-400 px-4 py-2 text-sm font-semibold text-white opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:bg-zinc-700"
              >
                Notify me
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Lever contribution SVG chart + accessible text list */}
      <LeverSavingsChart
        leverTotals={summary.leverTotals}
        monthlySavings={summary.monthlySavings}
      />

      {/* Per-line breakdown and top 3 model options */}
      <section aria-labelledby="per-line-heading" className="space-y-4">
        <h2 id="per-line-heading" className="text-lg font-semibold">
          Per-workload breakdown &amp; top 3 model options
        </h2>

        {summary.lineEntries.map(({ report, topOptions }, index) => (
          <article
            key={`${report.line.modelId}-${index}`}
            className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                  Workload line {index + 1} &middot;{" "}
                  {report.line.taskType.replace(/_/g, " ")}
                </p>
                <h3 className="mt-1 text-base font-bold text-zinc-900 sm:text-lg dark:text-zinc-100">
                  {report.currentModel.displayName} (
                  {formatWholeDollars(report.baselineMonthlyCost)}/mo){" "}
                  <span aria-hidden="true">&rarr;</span>{" "}
                  {report.recommendedModel.displayName} (
                  {formatWholeDollars(report.finalMonthlyCost)}/mo)
                </h3>
              </div>

              <div className="shrink-0 rounded-xl bg-emerald-50 px-3 py-1.5 text-right dark:bg-emerald-950/40">
                <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                  Monthly savings
                </p>
                <p className="text-base font-bold text-emerald-900 dark:text-emerald-200">
                  {formatWholeDollars(report.totalSavings)}/mo
                </p>
              </div>
            </div>

            <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-300">
              {report.reason}
            </p>

            <div className="mt-4">
              <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Top 3 eligible model options
              </h4>
              <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-3">
                {topOptions.map((option) => (
                  <div
                    key={option.model.id}
                    className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {option.model.displayName}
                        </span>
                        <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                          {option.qualityTier}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {option.isRecommended ? (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-900 dark:bg-blue-900/50 dark:text-blue-200">
                            Recommended
                          </span>
                        ) : null}
                        {option.isCurrent ? (
                          <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            Current
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                        Input {formatTokenPrice(option.inputPerMTok)} / Output{" "}
                        {formatTokenPrice(option.outputPerMTok)} per 1M tokens
                      </p>
                    </div>

                    <div className="mt-3 border-t border-zinc-200 pt-2 dark:border-zinc-800">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        List cost: {formatWholeDollars(option.monthlyCost)}/mo
                      </p>
                      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                        {option.tradeOff}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* Assumptions */}
      <section
        aria-labelledby="assumptions-heading"
        className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900/60"
      >
        <h2
          id="assumptions-heading"
          className="text-sm font-semibold text-zinc-900 dark:text-zinc-100"
        >
          Assumptions &amp; pricing basis
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-zinc-600 dark:text-zinc-400">
          <li>
            <strong>Routing easy share:</strong> Assumes {routingPct}% of
            requests on non-frontier workloads can route to the cheapest
            small-tier model (disabled when &ldquo;Must stay frontier&rdquo; is
            selected).
          </li>
          <li>
            <strong>Committed capacity discount:</strong> Assumes a flat{" "}
            {committedPct}% commitment discount applied last on remaining net
            spend.
          </li>
          <li>
            <strong>Pricing data:</strong> Uses verified standard global list
            prices recorded in <code>PRICING_SOURCES.md</code> (checked
            2026-12-18). Prompt cache write surcharges and hourly storage fees
            are excluded; only cache read rates are modeled.
          </li>
        </ul>
      </section>
    </div>
  );
}
