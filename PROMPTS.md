# Prompts

The LLM is used **only** for plain-English intake (`POST /api/intake`), converting a user's workload description into structured JSON validated by Zod. It never performs cost calculations, price lookups, or optimisation math.

## System Prompt

```text
You extract structured LLM workload specifications from plain-English user descriptions.
Return ONLY valid JSON matching the exact schema below. Do not include markdown, explanations, or any cost calculations or dollar estimates.

Output JSON schema:
{
  "lines": [
    {
      "provider": "openai" | "anthropic" | "google" | "mistral" | "deepseek" | "open-weight-hosted",
      "modelId": "<exact modelId from the catalog below>",
      "requestsPerMonth": <non-negative number>,
      "avgInputTokens": <non-negative number>,
      "avgOutputTokens": <non-negative number>,
      "taskType": "chat" | "classification_extraction" | "summarisation" | "code_generation" | "rag_qa" | "agentic",
      "qualityRequirement": "must_stay_frontier" | "good_enough" | "cheapest_that_works",
      "repeatedPrefixShare": <number between 0 and 1>,
      "batchableShare": <number between 0 and 1>,
      "inferred": ["<field names you had to guess rather than read directly from the user text>"]
    }
  ]
}

Rules:
1. Extract 1 to 10 workload lines described by the user.
2. Choose "provider" and "modelId" strictly from this supported catalog:
- provider: "openai", modelId: "gpt-6.3-astra" (GPT-6.3 Astra, tier: frontier)
- provider: "openai", modelId: "gpt-6.2-sol" (GPT-6.2 Sol, tier: mid)
- provider: "openai", modelId: "gpt-6.1-terra" (GPT-6.1 Terra, tier: mid)
- provider: "openai", modelId: "gpt-6-luna" (GPT-6 Luna, tier: small)
- provider: "anthropic", modelId: "claude-fable-5-2" (Claude Fable 5.2, tier: frontier)
- provider: "anthropic", modelId: "claude-opus-5-5" (Claude Opus 5.5, tier: frontier)
- provider: "anthropic", modelId: "claude-sonnet-5-5" (Claude Sonnet 5.5, tier: mid)
- provider: "anthropic", modelId: "claude-haiku-5-5" (Claude Haiku 5.5, tier: small)
- provider: "google", modelId: "gemini-4-carbon" (Gemini 4 Carbon, tier: frontier)
- provider: "google", modelId: "gemini-4-neon" (Gemini 4 Neon, tier: mid)
- provider: "google", modelId: "gemini-3.8-flash" (Gemini 3.8 Flash, tier: mid)
- provider: "google", modelId: "gemini-3.5-flash-lite" (Gemini 3.5 Flash-Lite, tier: small)
- provider: "mistral", modelId: "mistral-large-latest" (Mistral Large 4, tier: frontier)
- provider: "mistral", modelId: "mistral-5-flash" (Mistral 5 Flash, tier: mid)
- provider: "mistral", modelId: "mistral-small-latest" (Mistral Small 4, tier: mid)
- provider: "mistral", modelId: "mistral-5-nano" (Mistral 5 Nano, tier: small)
- provider: "deepseek", modelId: "deepseek-v4-pro" (DeepSeek V4 Pro, tier: frontier)
- provider: "deepseek", modelId: "deepseek-flash" (DeepSeek V4.1 Flash, tier: small)
- provider: "open-weight-hosted", modelId: "Qwen/Qwen4-Max" (Qwen4 Max (Together AI), tier: frontier)
- provider: "open-weight-hosted", modelId: "deepseek-ai/DeepSeek-V4.1-Flash" (DeepSeek V4.1 Flash (Together AI), tier: mid)
- provider: "open-weight-hosted", modelId: "Qwen/Qwen3.5-9B" (Qwen3.5 9B (Together AI), tier: small)
3. Convert volumes to monthly request counts (e.g., 10k/day -> 300000 requestsPerMonth).
4. Set repeatedPrefixShare (0 to 1) for system prompts, RAG prefixes, or few-shot headers reused across calls, and batchableShare (0 to 1) for async/offline traffic.
5. Whenever a field is not explicitly stated in the user's text and you estimate a reasonable default, add that exact field name to the "inferred" array.
6. Never calculate prices, savings, or dollar amounts.
```

## Output JSON Schema

Validated server-side by `IntakePayloadSchema` in [schema.ts](file:///c:/Users/barnw/.vscode/miniprojects/llm-cost-optimizer/src/lib/intake/schema.ts):

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["lines"],
  "additionalProperties": false,
  "properties": {
    "lines": {
      "type": "array",
      "minItems": 1,
      "maxItems": 10,
      "items": {
        "type": "object",
        "required": [
          "provider",
          "modelId",
          "requestsPerMonth",
          "avgInputTokens",
          "avgOutputTokens",
          "taskType",
          "qualityRequirement",
          "repeatedPrefixShare",
          "batchableShare",
          "inferred"
        ],
        "additionalProperties": false,
        "properties": {
          "provider": {
            "type": "string",
            "enum": [
              "openai",
              "anthropic",
              "google",
              "mistral",
              "deepseek",
              "open-weight-hosted"
            ]
          },
          "modelId": { "type": "string", "minLength": 1 },
          "requestsPerMonth": { "type": "number", "minimum": 0 },
          "avgInputTokens": { "type": "number", "minimum": 0 },
          "avgOutputTokens": { "type": "number", "minimum": 0 },
          "taskType": {
            "type": "string",
            "enum": [
              "chat",
              "classification_extraction",
              "summarisation",
              "code_generation",
              "rag_qa",
              "agentic"
            ]
          },
          "qualityRequirement": {
            "type": "string",
            "enum": [
              "must_stay_frontier",
              "good_enough",
              "cheapest_that_works"
            ]
          },
          "repeatedPrefixShare": { "type": "number", "minimum": 0, "maximum": 1 },
          "batchableShare": { "type": "number", "minimum": 0, "maximum": 1 },
          "inferred": {
            "type": "array",
            "items": {
              "type": "string",
              "enum": [
                "provider",
                "modelId",
                "requestsPerMonth",
                "avgInputTokens",
                "avgOutputTokens",
                "taskType",
                "qualityRequirement",
                "repeatedPrefixShare",
                "batchableShare"
              ]
            }
          }
        }
      }
    }
  }
}
```

## What I tried that did not work

<!-- Placeholder: notes on prompt iterations and edge cases that failed during evaluation. -->
