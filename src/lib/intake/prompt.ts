import { MODELS } from "../pricing/models";

const SUPPORTED_MODEL_CATALOG = MODELS.map(
  (model) =>
    `- provider: "${model.provider}", modelId: "${model.id}" (${model.displayName}, tier: ${model.qualityTier})`,
).join("\n");

export const INTAKE_SYSTEM_PROMPT = `You extract structured LLM workload specifications from plain-English user descriptions.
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
${SUPPORTED_MODEL_CATALOG}
3. Convert volumes to monthly request counts (e.g., 10k/day -> 300000 requestsPerMonth).
4. Set repeatedPrefixShare (0 to 1) for system prompts, RAG prefixes, or few-shot headers reused across calls, and batchableShare (0 to 1) for async/offline traffic.
5. Whenever a field is not explicitly stated in the user's text and you estimate a reasonable default, add that exact field name to the "inferred" array.
6. Never calculate prices, savings, or dollar amounts.`;
