import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/intake/route";
import {
  DAILY_LLM_BUDGET_USD,
  createInMemoryBudgetStore,
  getTodayUtcDate,
  reserveBudget,
  setBudgetStoreForTests,
  settleBudget,
} from "../src/lib/budget/daily-cap";
import * as intakeLlm from "../src/lib/intake/llm";
import { resetRateLimiter } from "../src/lib/intake/rate-limit";

describe("daily $5 LLM budget cap", () => {
  const originalApiKey = process.env.LLM_API_KEY;
  let fakeStore: ReturnType<typeof createInMemoryBudgetStore>;

  beforeEach(() => {
    resetRateLimiter();
    fakeStore = createInMemoryBudgetStore();
    setBudgetStoreForTests(fakeStore);
    process.env.LLM_API_KEY = "test-fake-key";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setBudgetStoreForTests(null);
    if (originalApiKey === undefined) {
      delete process.env.LLM_API_KEY;
    } else {
      process.env.LLM_API_KEY = originalApiKey;
    }
  });

  it("allows reservations while total reserved + spent stays at or below $5", async () => {
    const today = getTodayUtcDate();

    expect(await reserveBudget(2.5, today)).toBe(true);
    expect(await reserveBudget(2.5, today)).toBe(true);
    expect(fakeStore.getDay(today).reservedUsd).toBeCloseTo(5.0, 10);
  });

  it("refuses a reservation when it would push daily spend over $5", async () => {
    const today = getTodayUtcDate();

    expect(await reserveBudget(4.75, today)).toBe(true);
    expect(await reserveBudget(0.26, today)).toBe(false);
    expect(fakeStore.getDay(today).reservedUsd).toBeCloseTo(4.75, 10);
  });

  it("frees the unused difference when settled with a smaller actual cost", async () => {
    const today = getTodayUtcDate();

    expect(await reserveBudget(4.5, today)).toBe(true);
    // Settling $4.50 reserved for $1.00 actual frees $3.50 of remaining daily budget.
    await settleBudget(4.5, 1.0, today);

    expect(fakeStore.getDay(today).reservedUsd).toBeCloseTo(0, 10);
    expect(fakeStore.getDay(today).spentUsd).toBeCloseTo(1.0, 10);
    expect(await reserveBudget(4.0, today)).toBe(true);
    expect(await reserveBudget(0.01, today)).toBe(false);
  });

  it("returns budget_exhausted from POST /api/intake and never calls the LLM when reservation is refused", async () => {
    const today = getTodayUtcDate();
    // Exhaust the full $5 daily budget before the request arrives.
    expect(await reserveBudget(DAILY_LLM_BUDGET_USD, today)).toBe(true);

    const llmSpy = vi
      .spyOn(intakeLlm, "callIntakeLlm")
      .mockImplementation(async () => {
        throw new Error("LLM must not be called when daily budget is exhausted");
      });

    const request = new Request("http://localhost:3000/api/intake", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.77",
      },
      body: JSON.stringify({
        text: "We run 40k support chats a month on GPT-6.3 Astra.",
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json).toEqual({ ok: false, reason: "budget_exhausted" });
    expect(llmSpy).not.toHaveBeenCalled();
  });
});
