import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/intake/route";
import * as costOptimise from "../src/lib/cost/optimise";
import * as intakeLlm from "../src/lib/intake/llm";
import {
  RATE_LIMIT_MAX_REQUESTS,
  resetRateLimiter,
} from "../src/lib/intake/rate-limit";
import { INTAKE_MAX_TEXT_LENGTH } from "../src/lib/intake/schema";

function makeIntakeRequest(
  body: unknown,
  ip: string = "198.51.100.10",
): Request {
  return new Request("http://localhost:3000/api/intake", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/intake", () => {
  const originalApiKey = process.env.LLM_API_KEY;

  beforeEach(() => {
    resetRateLimiter();
    process.env.LLM_API_KEY = "test-fake-key";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalApiKey === undefined) {
      delete process.env.LLM_API_KEY;
    } else {
      process.env.LLM_API_KEY = originalApiKey;
    }
  });

  it("validates valid LLM JSON and returns ok: true", async () => {
    const fakePayload = {
      lines: [
        {
          provider: "anthropic",
          modelId: "claude-opus-5-5",
          requestsPerMonth: 1_500_000,
          avgInputTokens: 1_200,
          avgOutputTokens: 300,
          taskType: "rag_qa",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.6,
          batchableShare: 0.25,
          inferred: ["repeatedPrefixShare", "batchableShare"],
        },
      ],
    };

    const llmSpy = vi
      .spyOn(intakeLlm, "callIntakeLlm")
      .mockResolvedValue(JSON.stringify(fakePayload));

    const response = await POST(
      makeIntakeRequest({
        text: "We send 1.5M RAG Q&A calls per month to Claude Opus 5.5 with ~1200 input and 300 output tokens.",
      }),
    );

    expect(response.status).toBe(200);
    expect(llmSpy).toHaveBeenCalledOnce();

    const json = await response.json();
    expect(json).toEqual({
      ok: true,
      lines: fakePayload.lines,
    });
  });

  it("returns ok: false on invalid LLM JSON (missing field, wrong type, or out-of-range share) and never reaches cost engine", async () => {
    const optimiseSpy = vi.spyOn(costOptimise, "optimiseLine");

    const invalidResponses: string[] = [
      // Missing required field (avgOutputTokens)
      JSON.stringify({
        lines: [
          {
            provider: "openai",
            modelId: "gpt-6.3-astra",
            requestsPerMonth: 100_000,
            avgInputTokens: 500,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.5,
            batchableShare: 0.2,
            inferred: [],
          },
        ],
      }),
      // Wrong type (requestsPerMonth is a string)
      JSON.stringify({
        lines: [
          {
            provider: "openai",
            modelId: "gpt-6.3-astra",
            requestsPerMonth: "100000",
            avgInputTokens: 500,
            avgOutputTokens: 200,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.5,
            batchableShare: 0.2,
            inferred: [],
          },
        ],
      }),
      // Out-of-range share (repeatedPrefixShare > 1)
      JSON.stringify({
        lines: [
          {
            provider: "openai",
            modelId: "gpt-6.3-astra",
            requestsPerMonth: 100_000,
            avgInputTokens: 500,
            avgOutputTokens: 200,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 1.5,
            batchableShare: 0.2,
            inferred: [],
          },
        ],
      }),
      // Malformed non-JSON string
      "not valid json at all",
    ];

    for (const [index, badOutput] of invalidResponses.entries()) {
      vi.spyOn(intakeLlm, "callIntakeLlm").mockResolvedValueOnce(badOutput);

      const response = await POST(
        makeIntakeRequest(
          { text: "100k chat requests on GPT-6.3 Astra." },
          `198.51.100.${20 + index}`,
        ),
      );

      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.ok).toBe(false);
      expect(typeof json.reason).toBe("string");
      expect(json.reason.length).toBeGreaterThan(0);
    }

    expect(optimiseSpy).not.toHaveBeenCalled();
  });

  it("rejects empty or over-1000-character text with 400", async () => {
    const llmSpy = vi.spyOn(intakeLlm, "callIntakeLlm");

    const emptyRes = await POST(
      makeIntakeRequest({ text: "   " }, "198.51.100.30"),
    );
    expect(emptyRes.status).toBe(400);
    const emptyJson = await emptyRes.json();
    expect(emptyJson.ok).toBe(false);

    const tooLongRes = await POST(
      makeIntakeRequest(
        { text: "a".repeat(INTAKE_MAX_TEXT_LENGTH + 1) },
        "198.51.100.31",
      ),
    );
    expect(tooLongRes.status).toBe(400);
    const tooLongJson = await tooLongRes.json();
    expect(tooLongJson.ok).toBe(false);

    expect(llmSpy).not.toHaveBeenCalled();
  });

  it("returns ok: false (not 500) when the LLM times out or fails", async () => {
    const abortError = new Error("Timed out");
    abortError.name = "AbortError";

    vi.spyOn(intakeLlm, "callIntakeLlm").mockRejectedValueOnce(abortError);
    const timeoutRes = await POST(
      makeIntakeRequest({ text: "50k summaries/mo" }, "198.51.100.40"),
    );
    expect(timeoutRes.status).toBe(200);
    const timeoutJson = await timeoutRes.json();
    expect(timeoutJson.ok).toBe(false);
    expect(timeoutJson.reason).toContain("timed out");

    vi.spyOn(intakeLlm, "callIntakeLlm").mockRejectedValueOnce(
      new Error("Upstream 503"),
    );
    const errorRes = await POST(
      makeIntakeRequest({ text: "50k summaries/mo" }, "198.51.100.41"),
    );
    expect(errorRes.status).toBe(200);
    const errorJson = await errorRes.json();
    expect(errorJson.ok).toBe(false);
  });

  it("rate limits excessive requests from the same IP with 429", async () => {
    const ip = "198.51.100.50";
    vi.spyOn(intakeLlm, "callIntakeLlm").mockResolvedValue(
      JSON.stringify({
        lines: [
          {
            provider: "openai",
            modelId: "gpt-6-luna",
            requestsPerMonth: 1000,
            avgInputTokens: 100,
            avgOutputTokens: 50,
            taskType: "classification_extraction",
            qualityRequirement: "cheapest_that_works",
            repeatedPrefixShare: 0,
            batchableShare: 0,
            inferred: [],
          },
        ],
      }),
    );

    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i += 1) {
      const res = await POST(
        makeIntakeRequest({ text: "1k classifications/mo on GPT-6 Luna" }, ip),
      );
      expect(res.status).toBe(200);
    }

    const limitedRes = await POST(
      makeIntakeRequest({ text: "1k classifications/mo on GPT-6 Luna" }, ip),
    );
    expect(limitedRes.status).toBe(429);
    const limitedJson = await limitedRes.json();
    expect(limitedJson.ok).toBe(false);
  });
});
