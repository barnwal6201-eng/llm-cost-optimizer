import Link from "next/link";

export default function ReportNotFound() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <main className="mx-auto flex w-full max-w-2xl flex-col items-start px-4 py-16 sm:px-6">
        <p className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
          404 &middot; Report not found
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          We couldn&rsquo;t find that report
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 sm:text-base">
          The share link may have been mistyped or removed. You can run a fresh
          LLM cost analysis in under a minute.
        </p>
        <Link
          href="/"
          className="mt-6 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          Back to home
        </Link>
      </main>
    </div>
  );
}
