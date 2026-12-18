Project: LLM Cost Optimizer (Meterline assignment).
Stack: Next.js (App Router) + TypeScript + Tailwind CSS. Files in src/. Already set up and CI green.

Rules:
- Cost calculation and recommendations MUST be deterministic TypeScript code. No LLM in the math.
- LLM is used ONLY for plain-English intake (text -> structured JSON). Output must be validated with zod. If the LLM call fails or JSON is invalid, fall back to the manual form.
- LLM API key is server-side only (src/app/api/...). Never import it into client components. Read from process.env.LLM_API_KEY.
- Never hardcode secrets. Never commit .env files.
- Every price must come from an official pricing page. Record each in PRICING_SOURCES.md with URL and date checked. If you cannot verify a price, say so and leave it out. Do not invent numbers.
- Quality tier placements must be justified in MODEL_TIERS.md with a public benchmark, leaderboard, or provider doc link.
- Use Conventional Commits (feat:, fix:, docs:, test:, refactor:, chore:).
- Keep code readable, typed, no `any`.
- Explain briefly what you changed and why after each task.