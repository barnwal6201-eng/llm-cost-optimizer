# Architecture

## What I built and who it is for

LLM Cost Optimizer is a free, no-login web tool for engineers and founders who pay LLM API bills. A visitor describes their workload manually or in plain English, reviews the extracted fields, and gets a deterministic cost breakdown: current spend, cheaper model options, and savings from prompt caching, batch pricing, routing, and committed capacity, with a shareable report URL. Email capture happens only after results are shown. It is built as a lead-generation asset for Meterline: high-savings reports surface Meterline, small-savings reports honestly say so.

## Why this stack

Next.js (App Router) with TypeScript and Tailwind CSS. The tool needs server-side API routes for the LLM intake, lead capture, and report storage so no secrets reach the client, plus server-rendered shareable report pages with dynamic metadata and a dynamically generated Open Graph image — Next.js gives all of that in one deployable unit on Vercel. TypeScript matters because the cost engine's correctness depends on typed pricing, tier, and workload structures; a wrong field name should fail at compile time, not in a customer's savings figure. Tailwind keeps styling in the components without a prebuilt dashboard template. Supabase (Postgres) stores leads, reports, and the daily LLM budget, accessed only from the server via REST with row-level security and no public policies, which avoids shipping a client SDK or exposing keys.

## System diagram

```mermaid
flowchart TD
    Visitor[Visitor browser] --> Page[Next.js page: form + plain-English intake]
    Page -->|manual workload| Engine[Deterministic cost engine in TypeScript]
    Page -->|plain English| Intake[POST /api/intake]
    Intake --> RateLimit[Per-IP rate limit + 1000-char cap]
    RateLimit --> Budget[Supabase reserve_llm_budget: $5/day hard cap]
    Budget --> LLM[LLM: text to structured JSON only]
    LLM --> Validate[Zod schema validation]
    Validate -->|valid| Review[User reviews/edits inferred fields]
    Validate -->|invalid / timeout / budget exhausted| Fallback[Manual form with clear message]
    Review --> Engine
    Engine --> Results[Results: headline, per-line breakdown, lever chart, top 3 models]
    Results -->|save| Report[POST /api/report to Supabase reports to /r/id + OG image]
    Results -->|email| Lead[POST /api/lead to Supabase leads + Resend email]
```

## Data flow: plain-English input to final report

1. The user types a description (maximum 1,000 characters) and submits it to `POST /api/intake`.
2. The route rate-limits per IP (10 requests/minute, in memory per instance), then reserves worst-case spend against the $5 UTC-day budget in Supabase before any LLM call.
3. The LLM receives a fixed system prompt (see PROMPTS.md) with the supported model catalog and must return only JSON matching the workload schema. It never calculates prices or savings.
4. The response is validated with Zod, including model IDs against the catalog and share fields within 0–1. Invalid JSON, timeouts, and budget exhaustion all return `ok: false` with a reason, and the UI falls back to the manual form.
5. Extracted fields are shown for review before any calculation, with inferred values marked. The user can edit every field; form state persists across reloads via localStorage.
6. On calculate, the deterministic engine in `src/lib/cost/` applies levers in a fixed order — model downgrade, prompt caching, batch, routing, then committed capacity last on remaining spend — so no lever double-counts savings another lever already claimed.
7. Results render headline spend, per-line breakdowns with reasons, top-three model options, and a lever contribution chart. Saving creates a public `/r/[id]` report (email/company stripped) with a dynamically generated Open Graph image; leaving an email stores a lead and sends the report link via Resend.

## How LLM cost and latency are bounded

Plain-English intake is the only LLM call in the product. It uses a fixed small model, a 1,000-character input cap, an 800-token output cap, and a 10-second timeout. Before calling, the server estimates worst-case cost and atomically reserves it in Postgres (`reserve_llm_budget` in `supabase/schema.sql`, `src/lib/budget/daily-cap.ts`), so concurrent serverless instances cannot collectively exceed $5/day; after the call it settles to actual usage cost, keeping the worst-case reservation if usage data is missing. If the cap is hit or the RPC errors (failing closed), the route never calls the LLM and returns a `budget_exhausted` reason that sends the user to the manual form — the calculator itself has zero inference cost and stays fully available. Per-IP rate limiting bounds abuse of the intake, lead, and report endpoints, and lead input is length-capped and schema-validated. Latency is bounded by the timeout and by keeping the LLM out of the calculation path: results are pure TypeScript and render instantly.

## What I would change for 10,000 reports a day

The cost engine and report rendering scale horizontally as-is; they are stateless. The bottlenecks would be abuse protection and storage. I would move per-IP rate limiting from in-memory maps to a shared store (Redis/Upstash) so limits hold across instances, add a queue for transactional email instead of sending inline, put report pages behind CDN caching with the OG image cached per report ID, and add indexes plus a retention policy on the reports and leads tables. Pricing data would move from a static catalog snapshot to a versioned table updated by a scheduled job that re-checks official pricing pages and flags changes for review, so reports can state exactly which price version they used. Finally, I would add structured logging and alerting on intake parse-failure rate and daily LLM spend, because at that volume silent fallback to the manual form would hide a broken prompt or provider outage.
