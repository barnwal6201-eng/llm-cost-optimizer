# Build Log

## Day 1 - 2026-12-15
**Shipped today:** Repo setup, Next.js + TypeScript + Tailwind project, required docs skeleton, GitHub Actions CI (lint + type-check), green CI on main.
**Learned:** How CI checks differ from local checks. Local `tsc` passed because of generated `.next/types`, but CI failed on `LayoutProps`. Always test on a clean clone.
**Stuck on:** Copy-pasting Next.js files over my own folder (create-next-app refused non-empty folder). Also PowerShell does not understand `mkdir -p`.
**Tomorrow:** Build the cost engine (pure TypeScript, no AI) with tests, and start pricing data in PRICING_SOURCES.md.

## Day 2 — 2026-12-18
**Shipped today:** Pricing data layer with sources, and the cost engine with tests.
**Learned:** Prompt caching prices differ a lot by provider, so each one needs its own source.
**Stuck on:** An AI agent broke PRICING_SOURCES.md; restored it from git.
**Tomorrow:** Intake feature (LLM + zod validation).

## Day 3 — 2026-12-19
**Shipped today:** Plain-English intake (zod schema, API route with fallback, tests). Workload form with saved state. Results page with lever breakdown and honest-savings rules. Tier justifications in MODEL_TIERS.md.
**Learned:** Zod validates LLM output so bad JSON never reaches the cost engine. Tests that fake the LLM are faster and cost nothing.
**Stuck on:** Next.js build warned about a parent folder's lock file. Benchmark numbers from AI-generated docs need checking against the real links.
**Tomorrow:** Database, lead capture, email, and shareable result URL.

## Day 4 — 2026-12-20
**Shipped today:** $5/day LLM budget cap using a Supabase `reserve_llm_budget` function. Leads and reports tables with RLS and service-role grants. UI for saving the report and capturing email on the results page. Shareable report page at `/r/[id]`.
**Learned:** Supabase does not grant API access to new tables by default, so the server got "permission denied" until I ran the grants. The terminal log showed the real error, while the UI only showed "Could not save".
**Stuck on:** The "Unrecognized keys" bug. The report schema is strict, and the client sent fields it does not allow, so save returned 400 until the payload was limited to the allowed fields.
**Tomorrow:** Vercel deploy with environment variables, README completion, and the remaining docs.

## Day 5 — 2026-12-22
**Shipped today:** Build RETRO.md, METRICES.md, LANDING_COPY and deploy on vercel.