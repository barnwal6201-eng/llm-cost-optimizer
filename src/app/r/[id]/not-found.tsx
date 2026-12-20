import Link from "next/link";

export default function ReportNotFound() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-indigo-50/90 via-emerald-50/40 to-transparent dark:from-indigo-950/30 dark:via-emerald-950/10"
      />
      <main className="relative mx-auto flex w-full max-w-2xl flex-col items-start px-4 py-16 sm:px-6">
        <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold tracking-wider text-slate-600 uppercase dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          404 &middot; Report not found
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-zinc-50">
          We couldn&rsquo;t find that report
        </h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base dark:text-zinc-400">
          The share link may have been mistyped or removed. You can run a fresh
          LLM cost analysis in under a minute.
        </p>
        <Link
          href="/"
          className="mt-6 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
        >
          Back to home
        </Link>
      </main>
    </div>
  );
}
