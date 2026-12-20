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
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-8">
          <p className="text-xs font-semibold tracking-wider text-blue-600 uppercase dark:text-blue-400">
            Shared LLM Cost Report
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            LLM Cost Optimizer
          </h1>
        </header>

        <ResultsView summary={report.payload} savedReportId={report.id} />
      </main>
    </div>
  );
}
