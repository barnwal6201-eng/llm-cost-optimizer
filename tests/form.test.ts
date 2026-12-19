import { describe, expect, it } from "vitest";
import {
  FORM_STORAGE_KEY,
  createEmptyFormState,
  createEmptyLine,
  loadFormState,
  saveFormState,
  validateDraftLine,
  type PersistedFormState,
} from "../src/lib/intake/form-state";

describe("workload form validation and storage", () => {
  it("rejects negative or missing requests per month", () => {
    const negativeLine = {
      ...createEmptyLine("line-1"),
      requestsPerMonth: "-100",
      avgInputTokens: "800",
      avgOutputTokens: "200",
      repeatedPrefixShare: "0.5",
      batchableShare: "0.2",
    };

    const negativeResult = validateDraftLine(negativeLine);
    expect(negativeResult.valid).toBe(false);
    expect(negativeResult.errors.requestsPerMonth).toBe("Must be 0 or greater.");

    const missingLine = {
      ...negativeLine,
      requestsPerMonth: "   ",
    };
    const missingResult = validateDraftLine(missingLine);
    expect(missingResult.valid).toBe(false);
    expect(missingResult.errors.requestsPerMonth).toBe(
      "Requests per month is required.",
    );

    const validLine = {
      ...negativeLine,
      requestsPerMonth: "40000",
    };
    const validResult = validateDraftLine(validLine);
    expect(validResult.valid).toBe(true);
    expect(validResult.errors).toEqual({});
  });

  it("loads saved form state and falls back to an empty form when storage throws or returns invalid data", () => {
    const throwingStorage = {
      getItem(): string | null {
        throw new Error("SecurityError: localStorage is disabled");
      },
    };

    expect(loadFormState(throwingStorage)).toEqual(createEmptyFormState());

    const corruptedStorage = {
      getItem(): string | null {
        return "{not-valid-json";
      },
    };
    expect(loadFormState(corruptedStorage)).toEqual(createEmptyFormState());

    const store = new Map<string, string>();
    const memoryStorage = {
      getItem(key: string): string | null {
        return store.get(key) ?? null;
      },
      setItem(key: string, value: string): void {
        store.set(key, value);
      },
    };

    const saved: PersistedFormState = {
      description: "40k support chats a month",
      sourceMode: "ai_review",
      lines: [
        {
          ...createEmptyLine("line-1"),
          requestsPerMonth: "40000",
          avgInputTokens: "1200",
          avgOutputTokens: "300",
          inferred: ["avgInputTokens", "avgOutputTokens"],
        },
      ],
    };

    expect(saveFormState(saved, memoryStorage)).toBe(true);
    expect(store.has(FORM_STORAGE_KEY)).toBe(true);
    expect(loadFormState(memoryStorage)).toEqual(saved);

    const throwingWriter = {
      setItem(): void {
        throw new Error("QuotaExceededError");
      },
    };
    expect(saveFormState(saved, throwingWriter)).toBe(false);
  });
});
