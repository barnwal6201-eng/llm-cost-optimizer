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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
