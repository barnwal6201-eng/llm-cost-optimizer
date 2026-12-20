import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResultsView } from "@/components/ResultsView";
import { formatWholeDollars } from "@/lib/cost/engine";
import { REPORT_ID_REGEX } from "@/lib/leads/schema";
import { PublicReportPayloadSchema } from "@/lib/reports/schema";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function loadValidatedReport(id: string) {
  if (!REPORT_ID_REGEX.test(id)) {
    return null;
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return null;
  }

  const row = await supabase.getReportById(id);
  if (!row) {
    return null;
  }

  const parsed = PublicReportPayloadSchema.safeParse(row.payload);
  if (!parsed.success) {
    return null;
  }

  return {
    id: row.id,
    createdAt: row.createdAt,
    payload: parsed.data,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const report = await loadValidatedReport(id);
  if (!report) {
    return {
      title: "Report not found | LLM Cost Optimizer",
      description: "The requested LLM cost savings report could not be found.",
    };
  }

  const annual = formatWholeDollars(report.payload.annualSavings);
  const monthly = formatWholeDollars(report.payload.monthlySavings);
  const current = formatWholeDollars(report.payload.currentMonthlySpend);
  const optimised = formatWholeDollars(report.payload.optimisedMonthlySpend);

  return {
    title: `${annual}/yr LLM Savings Report | LLM Cost Optimizer`,
    description: `Estimated ${annual} in annual savings (${monthly}/mo), reducing monthly LLM spend from ${current} to ${optimised}.`,
  };
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await loadValidatedReport(id);
  if (!report) {
    notFound();
  }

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
              Shared LLM Cost Report
            </span>
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              Deterministic math &middot; Verified list pricing
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-zinc-50">
            LLM Cost Optimization Report
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-zinc-400">
            Deterministic spend and savings breakdown for this saved workload.
          </p>
        </header>

        <ResultsView summary={report.payload} savedReportId={report.id} />
      </main>
    </div>
  );
}
