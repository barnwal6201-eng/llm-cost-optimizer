"use client";

import { formatWholeDollars } from "@/lib/cost/engine";
import type { LeverTotals } from "@/lib/cost/results";

interface LeverSavingsChartProps {
  leverTotals: LeverTotals;
  monthlySavings: number;
}

interface LeverBarItem {
  key: keyof LeverTotals;
  label: string;
  shortLabel: string;
  amount: number;
  fillClass: string;
  bgClass: string;
  dotClass: string;
}

export function LeverSavingsChart({
  leverTotals,
  monthlySavings,
}: LeverSavingsChartProps) {
  const items: readonly LeverBarItem[] = [
    {
      key: "modelDowngrade",
      label: "Model downgrade",
      shortLabel: "Downgrade",
      amount: leverTotals.modelDowngrade,
      fillClass: "fill-indigo-600 dark:fill-indigo-400",
      bgClass: "bg-indigo-600 dark:bg-indigo-400",
      dotClass: "bg-indigo-600 dark:bg-indigo-400",
    },
    {
      key: "promptCaching",
      label: "Prompt caching",
      shortLabel: "Caching",
      amount: leverTotals.promptCaching,
      fillClass: "fill-emerald-600 dark:fill-emerald-400",
      bgClass: "bg-emerald-600 dark:bg-emerald-400",
      dotClass: "bg-emerald-600 dark:bg-emerald-400",
    },
    {
      key: "batch",
      label: "Batch processing",
      shortLabel: "Batch",
      amount: leverTotals.batch,
      fillClass: "fill-violet-600 dark:fill-violet-400",
      bgClass: "bg-violet-600 dark:bg-violet-400",
      dotClass: "bg-violet-600 dark:bg-violet-400",
    },
    {
      key: "routing",
      label: "Routing",
      shortLabel: "Routing",
      amount: leverTotals.routing,
      fillClass: "fill-amber-500 dark:fill-amber-400",
      bgClass: "bg-amber-500 dark:bg-amber-400",
      dotClass: "bg-amber-500 dark:bg-amber-400",
    },
    {
      key: "committedCapacity",
      label: "Committed capacity",
      shortLabel: "Committed",
      amount: leverTotals.committedCapacity,
      fillClass: "fill-slate-600 dark:fill-slate-400",
      bgClass: "bg-slate-600 dark:bg-slate-400",
      dotClass: "bg-slate-600 dark:bg-slate-400",
    },
  ];

  const positiveSum = items.reduce(
    (sum, item) => sum + Math.max(0, item.amount),
    0,
  );
  const maxAmount = Math.max(1, ...items.map((item) => Math.max(0, item.amount)));
  const chartWidth = 600;
  const labelWidth = 152;
  const valueWidth = 86;
  const barAreaWidth = chartWidth - labelWidth - valueWidth;
  const rowHeight = 42;
  const chartHeight = items.length * rowHeight + 12;

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2
            id="lever-chart-heading"
            className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg dark:text-zinc-50"
          >
            Savings breakdown by lever
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-zinc-400">
            Monthly savings added sequentially in fixed order so no reduction is
            counted twice.
          </p>
        </div>
        <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold tabular-nums text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
          Total: {formatWholeDollars(monthlySavings)}/mo
        </span>
      </div>

      {/* Stacked proportion strip */}
      <div className="mt-4">
        <div
          aria-hidden="true"
          className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800"
        >
          {positiveSum > 0
            ? items.map((item) => {
                if (item.amount <= 0) {
                  return null;
                }
                const pct = (item.amount / positiveSum) * 100;
                return (
                  <div
                    key={item.key}
                    style={{ width: `${pct}%` }}
                    className={`${item.bgClass} transition-all`}
                  />
                );
              })
            : null}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-labelledby="lever-chart-svg-title lever-chart-svg-desc"
            className="h-auto w-full overflow-visible"
          >
            <title id="lever-chart-svg-title">
              Monthly savings contribution by optimisation lever
            </title>
            <desc id="lever-chart-svg-desc">
              {items
                .map(
                  (item) =>
                    `${item.label}: ${formatWholeDollars(item.amount)} per month`,
                )
                .join("; ")}
            </desc>

            {items.map((item, idx) => {
              const y = idx * rowHeight + 8;
              const positiveAmount = Math.max(0, item.amount);
              const barWidth =
                positiveAmount > 0
                  ? Math.max(6, (positiveAmount / maxAmount) * barAreaWidth)
                  : 0;

              return (
                <g key={item.key}>
                  <text
                    x={0}
                    y={y + 20}
                    className="fill-slate-700 text-[13.5px] font-medium dark:fill-zinc-300"
                  >
                    {item.label}
                  </text>
                  <rect
                    x={labelWidth}
                    y={y + 5}
                    width={barAreaWidth}
                    height={22}
                    rx={6}
                    className="fill-slate-100 dark:fill-zinc-800"
                  />
                  {barWidth > 0 ? (
                    <rect
                      x={labelWidth}
                      y={y + 5}
                      width={barWidth}
                      height={22}
                      rx={6}
                      className={item.fillClass}
                    />
                  ) : null}
                  <text
                    x={chartWidth}
                    y={y + 20}
                    textAnchor="end"
                    className="fill-slate-900 text-[13.5px] font-semibold tabular-nums dark:fill-zinc-100"
                  >
                    {formatWholeDollars(item.amount)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <ul
          aria-label="Savings contribution by lever (text summary)"
          className="space-y-2 lg:col-span-5"
        >
          {items.map((item) => {
            const sharePct =
              monthlySavings > 0
                ? Math.round((item.amount / monthlySavings) * 100)
                : 0;

            return (
              <li
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-950/60"
              >
                <span className="flex min-w-0 items-center gap-2.5 font-medium text-slate-800 dark:text-zinc-200">
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.dotClass}`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                  {formatWholeDollars(item.amount)}/mo{" "}
                  <span className="ml-1 inline-block min-w-[2.75rem] text-right text-xs font-normal text-slate-500 dark:text-zinc-400">
                    ({sharePct}%)
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
