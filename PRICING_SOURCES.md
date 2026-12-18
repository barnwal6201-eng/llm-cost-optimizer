# Pricing Sources

All prices are in USD per 1M tokens for standard global endpoints. Lines marked (unverified) were not confirmed on an official page during this review. All other lines were checked on the official page listed on 2026-12-18.

> Cost engine scope: the engine ignores prompt cache storage fees and cache write costs, and uses only cache read prices (`cachedInputPerMTok`).

## OpenAI

- `gpt-6.3-astra` (GPT-6.3 Astra): input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- Prompt caching (`gpt-6.3-astra`): write $10.00 (30m) or $20.00 (12h) / read $0.40 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18 (unverified write)
- `gpt-6.2-sol` (GPT-6.2 Sol): input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- Prompt caching (`gpt-6.2-sol`): write $2.50 (30m) or $5.00 (12h) / read $0.10 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18 (unverified write)
- `gpt-6.1-terra` (GPT-6.1 Terra): input $1.00 / output $5.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- Prompt caching (`gpt-6.1-terra`): write $1.25 (30m) or $2.50 (12h) / read $0.05 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18 (unverified write)
- `gpt-6-luna` (GPT-6 Luna): input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18
- Prompt caching (`gpt-6-luna`): write $0.125 (30m) or $0.25 (12h) / read $0.01 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-18 (unverified write)
- Notes: Short-context rates (<= 272K input tokens) (unverified). Batch API 50% discount (`0.5` multiplier) (unverified).

## Anthropic

- `claude-fable-5-2` (Claude Fable 5.2): input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching (`claude-fable-5-2`): write $10.00 (5m) or $16.00 (1h) / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- `claude-opus-5-5` (Claude Opus 5.5): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching (`claude-opus-5-5`): write $5.00 (5m) or $8.00 (1h) / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- `claude-sonnet-5-5` (Claude Sonnet 5.5): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching (`claude-sonnet-5-5`): write $2.50 (5m) or $4.00 (1h) / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- `claude-haiku-5-5` (Claude Haiku 5.5, <= 100K tokens): input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Prompt caching (`claude-haiku-5-5`, <= 100K tokens): write $0.125 (5m) / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Notes: Claude Haiku 5.5 prompts > 100K tokens: $0.50 input / $2.50 output / $0.05 cache read (verified); $0.625 5m cache write (unverified). Message Batches API applies a 50% discount (`0.5` multiplier) and stacks with prompt caching (unverified).

## Google (Gemini)

- `gemini-4-carbon` (Gemini 4 Carbon): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching (`gemini-4-carbon`): write $0.00 (implicit caching only, no separate write fee) / read $0.20 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- `gemini-4-neon` (Gemini 4 Neon): input $3.00 / output $15.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching (`gemini-4-neon`): write $0.00 (implicit caching only, no separate write fee) / read $0.15 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- `gemini-3.8-flash` (Gemini 3.8 Flash): input $0.75 / output $3.75 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching (`gemini-3.8-flash`): write $0.00 (storage $0.50/1M tokens/hr) (unverified storage) / read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- `gemini-3.5-flash-lite` (Gemini 3.5 Flash-Lite): input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Prompt caching (`gemini-3.5-flash-lite`): write $0.00 (storage $1.00/1M tokens/hr) (unverified storage) / read $0.03 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-18
- Notes: Gemini 3.8 Flash rates are valid through 2026-12-31 (scheduled to increase to $1.50 input / $7.50 output / $0.15 cache read / $1.00/hr storage on 2027-01-01). Batch API 50% discount (`0.5` multiplier) (unverified). `gemini-4-hydrogen` was skipped because official search snippets conflicted between $1.50/$7.50 and $3.00/$15.00.

## Mistral

- `mistral-large-latest` (Mistral Large 4): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Prompt caching (`mistral-large-latest`): write $0.00 (billed at standard input rate) (unverified) / read $0.07 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- `mistral-5-flash` (Mistral 5 Flash): input $0.21 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Prompt caching (`mistral-5-flash`): write $0.00 (billed at standard input rate) (unverified) / read $0.025 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- `mistral-small-latest` (Mistral Small 4): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Prompt caching (`mistral-small-latest`): write not listed / read not listed — https://mistral.ai/pricing — checked 2026-12-18
- `mistral-5-nano` (Mistral 5 Nano): input $0.105 / output $0.30 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Prompt caching (`mistral-5-nano`): write $0.00 (billed at standard input rate) (unverified) / read $0.0125 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-18
- Notes: Batch API 50% discount (`0.5` multiplier) (unverified).

## DeepSeek

- `deepseek-v4-pro` (DeepSeek V4 Pro, Peak): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Prompt caching (`deepseek-v4-pro`, Peak): write $0.00 (automatic caching, cache miss billed at input rate) (unverified) / read $0.044 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- `deepseek-flash` (DeepSeek V4.1 Flash, Peak): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Prompt caching (`deepseek-flash`, Peak): write $0.00 (automatic caching, cache miss billed at input rate) (unverified) / read $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-18
- Notes: DeepSeek lists only two models (no third mid-tier model). Off-Peak rates (50% of Peak) are time-of-day discounts, not a Batch API multiplier (`batchDiscount: null`).

## Open-Weight Hosted (Together AI)

- `Qwen/Qwen4-Max` (Qwen4 Max): input $1.425 / output $4.275 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Prompt caching (`Qwen/Qwen4-Max`): write $0.00 (no separate write surcharge found) (unverified) / read $0.07125 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- `deepseek-ai/DeepSeek-V4.1-Flash` (DeepSeek V4.1 Flash): input $0.30 / output $1.20 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Prompt caching (`deepseek-ai/DeepSeek-V4.1-Flash`): write $0.00 (no separate write surcharge found) (unverified) / read $0.006 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- `Qwen/Qwen3.5-9B` (Qwen3.5 9B): input $0.17 / output $0.25 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-18
- Prompt caching (`Qwen/Qwen3.5-9B`): write not listed / read not listed — https://www.together.ai/pricing — checked 2026-12-18
- Notes: Together AI's 50% Batch discount applies to selected audio models only, so LLM serverless models have `batchDiscount: null`. Meta Llama models on Groq and Together AI could not be verified directly, so they were skipped.