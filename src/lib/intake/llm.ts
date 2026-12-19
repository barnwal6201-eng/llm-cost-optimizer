import { INTAKE_SYSTEM_PROMPT } from "./prompt";

export const DEFAULT_LLM_TIMEOUT_MS = 10_000;
const DEFAULT_LLM_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_LLM_MODEL = "gpt-6-luna";

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

/**
 * Isolated LLM provider call for plain-English intake.
 * Separated into its own module so tests can swap or mock it without touching
 * Next.js route exports, and so no secrets ever reach client bundles.
 */
export async function callIntakeLlm(
  text: string,
  apiKey: string,
  timeoutMs: number = DEFAULT_LLM_TIMEOUT_MS,
): Promise<string> {
  const baseUrl = (process.env.LLM_BASE_URL ?? DEFAULT_LLM_BASE_URL).replace(
    /\/+$/,
    "",
  );
  const model = process.env.LLM_MODEL ?? DEFAULT_LLM_MODEL;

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
        model,
        temperature: 0,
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

    return content;
  } finally {
    clearTimeout(timeoutId);
  }
}
