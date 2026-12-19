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
  amount: number;
  fillClass: string;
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
      amount: leverTotals.modelDowngrade,
      fillClass: "fill-blue-600 dark:fill-blue-500",
      dotClass: "bg-blue-600 dark:bg-blue-500",
    },
    {
      key: "promptCaching",
      label: "Prompt caching",
      amount: leverTotals.promptCaching,
      fillClass: "fill-emerald-600 dark:fill-emerald-500",
      dotClass: "bg-emerald-600 dark:bg-emerald-500",
    },
    {
      key: "batch",
      label: "Batch processing",
      amount: leverTotals.batch,
      fillClass: "fill-violet-600 dark:fill-violet-500",
      dotClass: "bg-violet-600 dark:bg-violet-500",
    },
    {
      key: "routing",
      label: "Routing",
      amount: leverTotals.routing,
      fillClass: "fill-amber-500 dark:fill-amber-400",
      dotClass: "bg-amber-500 dark:bg-amber-400",
    },
    {
      key: "committedCapacity",
      label: "Committed capacity",
      amount: leverTotals.committedCapacity,
      fillClass: "fill-slate-600 dark:fill-slate-400",
      dotClass: "bg-slate-600 dark:bg-slate-400",
    },
  ];

  const maxAmount = Math.max(1, ...items.map((item) => item.amount));
  const chartWidth = 640;
  const labelWidth = 156;
  const valueWidth = 84;
  const barAreaWidth = chartWidth - labelWidth - valueWidth;
  const rowHeight = 40;
  const chartHeight = items.length * rowHeight + 16;

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mb-4">
        <h2 id="lever-chart-heading" className="text-lg font-semibold">
          Savings breakdown by lever
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Monthly reduction contributed by each step in sequential order (no
          double counting).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 lg:items-center">
        <div className="lg:col-span-3">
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
              const y = idx * rowHeight + 12;
              const barWidth =
                item.amount > 0
                  ? Math.max(4, (item.amount / maxAmount) * barAreaWidth)
                  : 0;

              return (
                <g key={item.key}>
                  <text
                    x={0}
                    y={y + 18}
                    className="fill-zinc-700 text-[13px] font-medium dark:fill-zinc-300"
                  >
                    {item.label}
                  </text>
                  <rect
                    x={labelWidth}
                    y={y + 4}
                    width={barAreaWidth}
                    height={20}
                    rx={6}
                    className="fill-zinc-100 dark:fill-zinc-800"
                  />
                  {barWidth > 0 ? (
                    <rect
                      x={labelWidth}
                      y={y + 4}
                      width={barWidth}
                      height={20}
                      rx={6}
                      className={item.fillClass}
                    />
                  ) : null}
                  <text
                    x={chartWidth}
                    y={y + 18}
                    textAnchor="end"
                    className="fill-zinc-900 text-[13px] font-semibold dark:fill-zinc-100"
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
          className="space-y-2.5 lg:col-span-2"
        >
          {items.map((item) => {
            const sharePct =
              monthlySavings > 0
                ? Math.round((item.amount / monthlySavings) * 100)
                : 0;

            return (
              <li
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
              >
                <span className="flex min-w-0 items-center gap-2 font-medium text-zinc-800 dark:text-zinc-200">
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.dotClass}`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="shrink-0 font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatWholeDollars(item.amount)}/mo{" "}
                  <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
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
