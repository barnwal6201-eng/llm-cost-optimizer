import {
  INTAKE_MODEL_ID,
  MAX_INTAKE_OUTPUT_TOKENS,
} from "../budget/daily-cap";
import { INTAKE_SYSTEM_PROMPT } from "./prompt";

export const DEFAULT_LLM_TIMEOUT_MS = 10_000;
const DEFAULT_LLM_BASE_URL = "https://api.openai.com/v1";

export interface LlmTokenUsage {
  promptTokens: number;
  completionTokens: number;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
}

/**
 * Isolated LLM provider call for plain-English intake.
 * Uses a fixed intake model (`INTAKE_MODEL_ID`) and output token cap
 * (`MAX_INTAKE_OUTPUT_TOKENS = 800`) so worst-case cost is strictly bounded.
 */
export async function callIntakeLlm(
  text: string,
  apiKey: string,
  timeoutMs: number = DEFAULT_LLM_TIMEOUT_MS,
  onUsage?: (usage: LlmTokenUsage) => void,
): Promise<string> {
  const baseUrl = (process.env.LLM_BASE_URL ?? DEFAULT_LLM_BASE_URL).replace(
    /\/+$/,
    "",
  );

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: INTAKE_MODEL_ID,
        temperature: 0,
        max_tokens: MAX_INTAKE_OUTPUT_TOKENS,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: INTAKE_SYSTEM_PROMPT },
          { role: "user", content: text },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`LLM provider returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as ChatCompletionResponse;
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.trim().length === 0) {
      throw new Error("LLM provider returned an empty response");
    }

    const promptTokens = payload.usage?.prompt_tokens;
    const completionTokens = payload.usage?.completion_tokens;
    if (
      typeof promptTokens === "number" &&
      Number.isFinite(promptTokens) &&
      typeof completionTokens === "number" &&
      Number.isFinite(completionTokens)
    ) {
      onUsage?.({ promptTokens, completionTokens });
    }

    return content;
  } finally {
    clearTimeout(timeoutId);
  }
}
