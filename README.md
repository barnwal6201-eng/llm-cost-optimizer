# LLM Cost Optimizer

A free tool that shows engineers and founders how much they can save on LLM API bills by switching to cheaper models, using prompt caching, batch pricing, routing, and committed capacity. All cost calculations run deterministically in TypeScript; an optional LLM step only parses plain-English descriptions into structured workload fields.

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in the values you need
npm run dev
```

Open `http://localhost:3000`. If you enable Supabase persistence (daily LLM budget cap, saved `/r/[id]` reports, and lead capture), run [supabase/schema.sql](supabase/schema.sql) and [supabase/leads.sql](supabase/leads.sql) in the Supabase SQL Editor first.

## Environment variables

All variable names match `.env.example`:

| Name | Required / Optional | Where used | Notes |
| --- | --- | --- | --- |
| `LLM_API_KEY` | Optional | Server (`src/app/api/intake/route.ts`) | Required only for plain-English intake; manual form works without it. |
| `LLM_BASE_URL` | Optional | Server (`src/lib/intake/llm.ts`) | OpenAI-compatible API base URL; defaults to `https://api.openai.com/v1`. |
| `LLM_MODEL` | Optional | Server | Listed in `.env.example` (`gpt-6-luna`); server intake uses fixed `gpt-6-luna`. |
| `SUPABASE_URL` | Optional | Server (`src/lib/supabase/server.ts`, `src/lib/budget/daily-cap.ts`) | Required for report saving, lead capture, and persistent daily budget cap. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server (`src/lib/supabase/server.ts`, `src/lib/budget/daily-cap.ts`) | Required with `SUPABASE_URL`; never expose with `NEXT_PUBLIC_` or in client code. |
| `DAILY_LLM_BUDGET_USD` | Optional | Server | Set to `5` in `.env.example`, matching `DAILY_LLM_BUDGET_USD = 5` in code. |
| `RESEND_API_KEY` | Optional | Server | Reserved for email delivery; not yet wired. |
| `RESEND_FROM_EMAIL` | Optional | Server | Reserved for email delivery; not yet wired. |
| `NEXT_PUBLIC_APP_URL` | Optional | Public | Public base URL (`http://localhost:3000` locally, or your Vercel URL in production). |

## Deploy to Vercel

1. Import the GitHub repository into Vercel.
2. Add the environment variables from `.env.example` in **Vercel Project Settings -> Environment Variables** (never commit `.env.local` or secrets to git).
3. Run the initial deployment.
4. Set `NEXT_PUBLIC_APP_URL` to your assigned `https://...vercel.app` URL (and redeploy so runtime config updates).

## Live URL

Live URL: TBD

## Tests

Run the full local verification suite:

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

## Decisions

1. **Deterministic TypeScript math with no LLM in cost calculations:** Running all pricing and lever math in pure TypeScript (`src/lib/cost/`) guarantees reproducible, auditable savings numbers and zero inference cost per calculation, at the trade-off of encoding optimisation levers and default shares in code rather than adapting them dynamically with an LLM.
2. **Supabase over Firebase via server-only REST (`fetch`):** Using Postgres with strict Row Level Security (no public policies) and server-side PostgREST calls avoids client SDK bundle weight and external ORM dependencies, while giving up direct client queries and automatic type generation from an SDK.
3. **Atomic Postgres reservation for the `$5` daily LLM budget:** Reserving worst-case intake spend in `daily_llm_spend` via `reserve_llm_budget` enforces a hard cross-instance spending cap in serverless environments, whereas keeping the per-IP rate limiter in memory trades strict global IP throttling for MVP simplicity.
4. **Prompt caching models cache read rates (`cachedInputPerMTok`) only:** Excluding cache write premiums and storage fees keeps user inputs simple without requiring TTL or cache-hit churn estimates, at the trade-off of slightly overstating net caching savings on workloads with frequent cache misses.
5. **Lead email capture and report saving placed after results:** Showing `"Save this report"` (`/r/[id]`) and `"Get this report by email"` below the full breakdown avoids gating the calculator behind an email wall, while giving up lead capture from visitors who leave before scrolling past the results.

## Known limitations

- Prompt cache write surcharges and storage fees are excluded from calculations; only cache read rates (`cachedInputPerMTok`) are modeled (see [PRICING_SOURCES.md](PRICING_SOURCES.md)).
- Model prices and quality tiers are a static catalog snapshot checked on `2026-12-18` (some secondary fields such as batch multipliers or cache writes are marked `(unverified)` in [PRICING_SOURCES.md](PRICING_SOURCES.md)) and do not update automatically.
- - Plain-English LLM intake is optional and capped at `$5`/UTC day (and limited per server instance to 10 requests/minute/IP in memory); if unconfigured or exhausted, users fall back to the manual form.
- Routing easy-request share (`30%`) and committed-capacity discount (`20%`) use fixed assumed defaults rather than workload-specific benchmarks.
- `POST /api/lead` persists lead emails in Supabase (`public.leads`) without sending emails yet (`RESEND_API_KEY` is not wired), and the `"Tell me when prices drop for my stack"` signup button is currently disabled.

## Demo video

_(add link here)_

## Screenshots

_(add at least 3)_
