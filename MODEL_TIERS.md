# Model Quality Tiers

Quality tier placements (`frontier`, `mid`, `small`) for every model in [models.ts](file:///c:/Users/barnw/.vscode/miniprojects/llm-cost-optimizer/src/lib/pricing/models.ts) are justified below using official provider documentation and public benchmarks/leaderboards, checked **2026-12-19**.

## Sub-Half-Price Frontier Audit

The highest-priced `frontier` models in the catalog are `gpt-6.3-astra` and `claude-fable-5-2` at **$8.00 input / $40.00 output** per 1M tokens. Three models previously placed in `frontier` are priced at less than half of that (**< $4.00 input / $20.00 output**):

1. **`mistral-large-latest` (Mistral Large 4 — $0.70 / $2.10) — Moved from `frontier` to `mid`**:
   Although Mistral markets it as their flagship model (https://mistral.ai/news/introducing-mistral-large-4/, https://docs.mistral.ai/models/mistral-large-4-0/), on the independent **Artificial Analysis Intelligence Index** (https://artificialanalysis.ai/) Mistral Large 4 scores **23–26**, well below top frontier models at **55–62** (`Claude Fable 5.2`: 62, `GPT-6.3 Astra`: 61, `Gemini 4 Neon`: 59, `Claude Opus 5.5`: 55) and even below `Qwen4 Max` (**43**) and `DeepSeek V4.1 Flash` (**31–38**). Moving it to `mid` prevents `must_stay_frontier` workloads from downgrading to a lower-intelligence tier on price alone.
2. **`deepseek-v4-pro` (DeepSeek V4 Pro — $1.32 / $3.96) — Kept in `frontier`**:
   Justified by DeepSeek's official documentation and model hub (https://api-docs.deepseek.com, https://huggingface.co/deepseek-ai): 1.6T total / 49B active sparse-attention MoE flagship reporting **87.9%** on Terminal-Bench 2.1, **83.3%** on CyberGym, and **42.7% / 60.0% (with tools)** on Humanity's Last Exam.
3. **`Qwen/Qwen4-Max` (Qwen4 Max — $1.425 / $4.275) — Kept in `frontier`**:
   Justified by its **43** score on the **Artificial Analysis Intelligence Index** (https://artificialanalysis.ai/), **#6** ranking on Code Arena, **52.69** on Work360, and Alibaba's official 2.4T-parameter (71B active) flagship specification (https://www.together.ai/pricing).

---

## Tier Justifications by Provider

### OpenAI
- **`gpt-6.3-astra` (`frontier`, $8.00 / $40.00)**: Flagship OpenAI model; scores **61** on the Artificial Analysis Intelligence Index (https://artificialanalysis.ai/), **98%** on FrontierMath Tier 4, and **99.9%** on ARC-AGI-3 per OpenAI's official release and docs (https://openai.com/index/introducing-gpt-6-3-astra/, https://developers.openai.com/api/docs/models/all).
- **`gpt-6.2-sol` (`mid`, $2.00 / $10.00)**: Positioned by OpenAI as the balanced everyday coding and operational tier below Astra (https://openai.com/index/introducing-gpt-6-2-astra-and-sol/, https://developers.openai.com/api/docs/models/all).
- **`gpt-6.1-terra` (`mid`, $1.00 / $5.00)**: Specialized fast/efficient mid-tier model for visual reasoning, computer use, and writing in OpenAI's model lineup (https://developers.openai.com/api/docs/models/all).
- **`gpt-6-luna` (`small`, $0.10 / $0.50)**: Economy high-volume tier designed for fast, repetitive tasks (https://developers.openai.com/api/docs/models/all, https://openai.com/api/pricing/).

### Anthropic
- **`claude-fable-5-2` (`frontier`, $8.00 / $40.00)**: Anthropic's top specialist flagship; scores **62** on the Artificial Analysis Intelligence Index (https://artificialanalysis.ai/) and handles long-horizon agentic coding and orchestration (https://platform.claude.com/docs/en/about-claude/pricing).
- **`claude-opus-5-5` (`frontier`, $4.00 / $20.00)**: Scores **55** on the Artificial Analysis Intelligence Index (https://artificialanalysis.ai/) and **81.8%** on OSWorld 2.0; Anthropic's flagship daily driver for complex coding and knowledge work (https://platform.claude.com/docs/en/about-claude/pricing).
- **`claude-sonnet-5-5` (`mid`, $2.00 / $10.00)**: Mid-tier speed/intelligence model for well-scoped coding and structured tasks, over 30% faster than prior Sonnet generations (https://platform.claude.com/docs/en/about-claude/pricing).
- **`claude-haiku-5-5` (`small`, $0.10 / $0.50 <= 100K)**: Smallest, fastest Anthropic tier built for classification, extraction, routing, and latency-sensitive volume (https://platform.claude.com/docs/en/about-claude/pricing).

### Google (Gemini)
- **`gemini-4-carbon` (`frontier`, $4.00 / $20.00)**: Google's highest-capability flagship reasoning model, scoring in the high-50s on the Artificial Analysis Intelligence Index (https://artificialanalysis.ai/) and ~88.2% on SEC-bench Pro (https://deepmind.google/models/, https://ai.google.dev/gemini-api/docs/pricing).
- **`gemini-4-neon` (`mid`, $3.00 / $15.00)**: Placed in `mid` as Google's speed/efficiency step below Carbon in our tiering (though `xhigh` effort reaches **59** on Artificial Analysis Intelligence Index: https://artificialanalysis.ai/, https://deepmind.google/models/).
- **`gemini-3.8-flash` (`mid`, $0.75 / $3.75)**: High-speed Flash-tier model with strong agentic coding (~90.8% Terminal-Bench 2.1), sitting cleanly in `mid` above Flash-Lite (https://ai.google.dev/, https://ai.google.dev/gemini-api/docs/pricing).
- **`gemini-3.5-flash-lite` (`small`, $0.30 / $2.50)**: Smallest, lowest-cost Flash-Lite model built for high-throughput routing and classification (~54% Terminal-Bench 2.1, https://ai.google.dev/gemini-api/docs/pricing).

### Mistral
- **`mistral-large-latest` (`mid`, $0.70 / $2.10)**: **Moved from `frontier` to `mid`** (see audit above). Official Mistral docs & Artificial Analysis Intelligence Index (https://docs.mistral.ai/models/mistral-large-4-0/, https://artificialanalysis.ai/).
- **`mistral-5-flash` (`mid`, $0.21 / $0.60)**: 422B-total / 24B-active MoE built for efficient agentic and coding workloads (https://mistral.ai/news/mistral-5-nano-and-flash/, https://mistral.ai/pricing).
- **`mistral-small-latest` (`mid`, $0.15 / $0.60)**: 119B-total / ~6.5B-active hybrid instruct-and-reasoning MoE (https://mistral.ai/news/introducing-mistral-small-4/, https://mistral.ai/pricing).
- **`mistral-5-nano` (`small`, $0.105 / $0.30)**: Compact 95B-total / 6.7B-active MoE designed to run on a single Hopper GPU for high-volume, cost-sensitive workloads (https://mistral.ai/news/mistral-5-nano-and-flash/, https://mistral.ai/pricing).

### DeepSeek
- **`deepseek-v4-pro` (`frontier`, $1.32 / $3.96)**: Kept in `frontier` per official DeepSeek docs and model hub benchmarks (https://api-docs.deepseek.com, https://huggingface.co/deepseek-ai).
- **`deepseek-flash` (`small`, $0.30 / $1.20)**: DeepSeek's low-cost fast tier (scores **31–38** on Artificial Analysis Intelligence Index: https://artificialanalysis.ai/, https://api-docs.deepseek.com/quick_start/pricing).

### Open-Weight Hosted (Together AI)
- **`Qwen/Qwen4-Max` (`frontier`, $1.425 / $4.275)**: Kept in `frontier` (Artificial Analysis Intelligence Index **43**, Code Arena **#6**: https://artificialanalysis.ai/, https://www.together.ai/pricing).
- **`deepseek-ai/DeepSeek-V4.1-Flash` (`mid`, $0.30 / $1.20)**: Scores **31–38** on Artificial Analysis Intelligence Index (https://artificialanalysis.ai/), serving as the mid-tier open-weight option on Together AI (https://www.together.ai/pricing).
- **`Qwen/Qwen3.5-9B` (`small`, $0.17 / $0.25)**: Compact 9B dense/hybrid model (~82.5 MMLU-Pro, ~91.5 IFEval) built for single-GPU high-throughput workloads (https://huggingface.co/Qwen/Qwen3.5-9B, https://www.together.ai/pricing).
