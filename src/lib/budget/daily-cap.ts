import { getModelById } from "../pricing/models";
import type { Model } from "../pricing/types";

/**
 * Hard daily spend ceiling across all server instances for plain-English LLM
 * intake ($5.00 USD per UTC day). Requests beyond this cap fall back to the
 * manual form.
 */
export const DAILY_LLM_BUDGET_USD = 5;

/** Fixed catalog model used for plain-English intake. */
export const INTAKE_MODEL_ID = "gpt-6-luna";

/** Hard cap on output tokens requested from the intake LLM per call. */
export const MAX_INTAKE_OUTPUT_TOKENS = 800;

const TOKENS_PER_MILLION = 1_000_000;

export interface DailyBudgetRow {
  reservedUsd: number;
  spentUsd: number;
}

export interface BudgetStore {
  reserve(day: string, amountUsd: number, capUsd: number): Promise<boolean>;
  settle(day: string, reservedUsd: number, actualUsd: number): Promise<void>;
}

export function getTodayUtcDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getIntakeModel(): Model {
  const model = getModelById(INTAKE_MODEL_ID);
  if (!model) {
    throw new Error(`Intake model "${INTAKE_MODEL_ID}" is missing from catalog.`);
  }
  return model;
}

/**
 * Estimates worst-case USD cost for a request using the model's list prices.
 */
export function estimateMaxCostUsd(
  inputTokens: number,
  maxOutputTokens: number,
  model: Model,
): number {
  const safeInput = Math.max(0, Number.isFinite(inputTokens) ? inputTokens : 0);
  const safeOutput = Math.max(
    0,
    Number.isFinite(maxOutputTokens) ? maxOutputTokens : 0,
  );

  return (
    (safeInput * model.price.inputPerMTok +
      safeOutput * model.price.outputPerMTok) /
    TOKENS_PER_MILLION
  );
}

/**
 * Creates a fake in-memory store mirroring `daily_llm_spend` for local dev
 * and unit tests without Supabase credentials.
 */
export function createInMemoryBudgetStore(): BudgetStore & {
  getDay(day: string): DailyBudgetRow;
  clear(): void;
} {
  const rows = new Map<string, DailyBudgetRow>();

  return {
    async reserve(
      day: string,
      amountUsd: number,
      capUsd: number,
    ): Promise<boolean> {
      if (amountUsd < 0 || capUsd <= 0) {
        return false;
      }
      const existing = rows.get(day) ?? { reservedUsd: 0, spentUsd: 0 };
      if (existing.reservedUsd + existing.spentUsd + amountUsd > capUsd) {
        return false;
      }
      rows.set(day, {
        reservedUsd: existing.reservedUsd + amountUsd,
        spentUsd: existing.spentUsd,
      });
      return true;
    },

    async settle(
      day: string,
      reservedUsd: number,
      actualUsd: number,
    ): Promise<void> {
      const existing = rows.get(day);
      if (!existing) {
        return;
      }
      const safeReserved = Math.max(0, reservedUsd);
      const safeActual = Math.max(0, actualUsd);
      rows.set(day, {
        reservedUsd: Math.max(0, existing.reservedUsd - safeReserved),
        spentUsd: Math.max(0, existing.spentUsd + safeActual),
      });
    },

    getDay(day: string): DailyBudgetRow {
      return rows.get(day) ?? { reservedUsd: 0, spentUsd: 0 };
    },

    clear(): void {
      rows.clear();
    },
  };
}

function createSupabaseBudgetStore(): BudgetStore | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return null;
  }

  const callRpc = async <T>(
    fnName: string,
    args: Record<string, string | number>,
  ): Promise<T> => {
    const response = await fetch(`${url}/rest/v1/rpc/${fnName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify(args),
    });

    if (!response.ok) {
      throw new Error(`Supabase RPC ${fnName} failed (${response.status})`);
    }

    return (await response.json()) as T;
  };

  return {
    async reserve(
      day: string,
      amountUsd: number,
      capUsd: number,
    ): Promise<boolean> {
      try {
        const allowed = await callRpc<boolean>("reserve_llm_budget", {
          p_day: day,
          p_amount: amountUsd,
          p_cap: capUsd,
        });
        return allowed === true;
      } catch {
        // Fail closed on Supabase error so the $5 cap cannot be bypassed.
        console.warn("Supabase reserve_llm_budget RPC failed; denying intake.");
        return false;
      }
    },

    async settle(
      day: string,
      reservedUsd: number,
      actualUsd: number,
    ): Promise<void> {
      try {
        await callRpc<null>("settle_llm_budget", {
          p_day: day,
          p_reserved: Math.max(0, reservedUsd),
          p_actual: Math.max(0, actualUsd),
        });
      } catch {
        console.warn("Supabase settle_llm_budget RPC failed.");
      }
    },
  };
}

const defaultMemoryStore = createInMemoryBudgetStore();
let testOverrideStore: BudgetStore | null = null;

export function setBudgetStoreForTests(store: BudgetStore | null): void {
  testOverrideStore = store;
}

export function resetDefaultBudgetStoreForTests(): void {
  defaultMemoryStore.clear();
}

function resolveBudgetStore(): BudgetStore {
  if (testOverrideStore) {
    return testOverrideStore;
  }
  return createSupabaseBudgetStore() ?? defaultMemoryStore;
}

export async function reserveBudget(
  amountUsd: number,
  day: string = getTodayUtcDate(),
): Promise<boolean> {
  return resolveBudgetStore().reserve(
    day,
    Math.max(0, amountUsd),
    DAILY_LLM_BUDGET_USD,
  );
}

export async function settleBudget(
  reservedUsd: number,
  actualUsd: number,
  day: string = getTodayUtcDate(),
): Promise<void> {
  const safeReserved = Math.max(0, reservedUsd);
  const safeActual = Math.max(0, actualUsd);
  await resolveBudgetStore().settle(day, safeReserved, safeActual);
}
