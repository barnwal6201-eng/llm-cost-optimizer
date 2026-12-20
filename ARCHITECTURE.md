# Architecture

## Daily $5 LLM Intake Budget Cap

Plain-English intake (`POST /api/intake`) is the only feature that calls an external LLM. To prevent unbounded spend across serverless instances, we enforce a hard **`$5.00` UTC-day budget** (`DAILY_LLM_BUDGET_USD = 5`) in Supabase Postgres (`supabase/schema.sql`, `src/lib/budget/daily-cap.ts`):

- **Why Supabase atomic RPC instead of in-memory counters:** In serverless deployments, each server instance has isolated memory. Storing `reserved_usd` and `spent_usd` per UTC `day` in `daily_llm_spend` and reserving via an atomic `INSERT ... ON CONFLICT (day) DO UPDATE ... WHERE` function (`reserve_llm_budget`) guarantees the global spend cap holds even under concurrent traffic across multiple instances. (The per-IP rate limit in `src/lib/intake/rate-limit.ts` remains in memory per instance for MVP.)
- **Reserve before call, settle after:** Every intake request uses a fixed model (`gpt-6-luna`), `1,000`-character input cap, `10`-second timeout, and `max_tokens: 800` output cap. Before calling the LLM, the route estimates the worst-case request cost (`estimateMaxCostUsd`) and calls `reserveBudget`. After the LLM responds, `settleBudget` replaces the reservation with the actual cost from `usage` (keeping the worst-case reservation if `usage` is missing).
- **What happens when the cap is hit:** If `reserve_llm_budget` returns `false` (or the Supabase RPC errors, failing closed), `/api/intake` never calls the LLM and immediately returns HTTP `200` with `{ ok: false, reason: "budget_exhausted" }`. The client displays a clear message that today's `$5` AI intake budget has been reached and opens the manual workload form, so cost calculations remain 100% available.
