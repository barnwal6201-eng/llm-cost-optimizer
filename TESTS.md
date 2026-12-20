# Tests

## How to Run

Run the full Vitest suite:

```bash
npm test
```

Additional project checks:

```bash
npm run lint
npx tsc --noEmit
```

## Test Files

- `tests/pricing.test.ts` — Verifies the seed pricing catalog (`src/lib/pricing/models.ts`) covers all 6 providers, has unique model IDs, non-negative input/output/cached prices, valid batch discount multipliers `(0, 1]`, `YYYY-MM-DD` check dates, and valid `https:` `sourceUrl` values.
- `tests/cost.test.ts` — Verifies the deterministic cost engine (`src/lib/cost/engine.ts`) and 5-step optimisation pipeline (`src/lib/cost/optimise.ts`), including no double counting of caching on replaced models, the `"honest small savings"` flag under `$50/mo`, zero savings for `null` cache or batch fields, exact summation of lever savings to total reduction, `must_stay_frontier` tier enforcement, `cheapest_that_works` task-tier gating, and unrounded intermediate math.
- `tests/intake.test.ts` — Verifies the plain-English intake schema and `POST /api/intake` route (`src/lib/intake/schema.ts`, `src/app/api/intake/route.ts`) with a mocked LLM caller (no real API calls): valid LLM JSON returns `ok: true`, invalid JSON / missing fields / wrong types / out-of-range shares / unknown models return `ok: false` without invoking the cost engine, empty or >1000-character inputs return HTTP `400`, LLM timeouts/errors return `ok: false` (never `500`), and per-IP rate limiting returns HTTP `429`.
- `tests/form.test.ts` — Verifies client form validation and persistence helpers (`src/lib/intake/form-state.ts`): rejecting missing or negative request counts using the shared Zod schema, and loading/saving `localStorage` state with safe fallback to an empty form when storage throws or contains corrupted data.
- `tests/results.test.ts` — Verifies pure results rules and aggregation (`src/lib/cost/results.ts`): the honest-savings threshold (`< $50/mo` shows honest message instead of CTA), the Meterline CTA threshold (`> $1,000/mo` / `> $12,000/yr`), and top-3 eligible model selection with deterministic trade-off text.
- `tests/budget.test.ts` — Verifies the `$5` daily LLM budget cap (`src/lib/budget/daily-cap.ts`) and `POST /api/intake` exhaustion path using a fake in-memory budget store: allows reservations under `$5`, refuses reservations over `$5`, settles actual cost to free unused difference, and returns `{ ok: false, reason: "budget_exhausted" }` without calling the LLM when exhausted.
- `tests/leads-reports.test.ts` — Verifies lead and public report Zod schemas and API routes (`src/lib/leads/schema.ts`, `src/lib/reports/schema.ts`, `src/app/api/lead/route.ts`, `src/app/api/report/route.ts`) with a mocked Supabase server client: rejects invalid emails, strictly rejects free-text/extra keys on report payloads, rejects invalid `/api/lead` requests with `ok: false` without touching the database, and generates 10+ character IDs on valid `/api/report` saves.
