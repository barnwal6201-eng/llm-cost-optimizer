import { NextResponse } from "next/server";
import {
  MAX_INTAKE_OUTPUT_TOKENS,
  estimateMaxCostUsd,
  getIntakeModel,
  reserveBudget,
  settleBudget,
} from "@/lib/budget/daily-cap";
import { DEFAULT_LLM_TIMEOUT_MS, callIntakeLlm } from "@/lib/intake/llm";
import { INTAKE_SYSTEM_PROMPT } from "@/lib/intake/prompt";
import { checkRateLimit } from "@/lib/intake/rate-limit";
import {
  IntakePayloadSchema,
  IntakeRequestSchema,
  type IntakeResponse,
} from "@/lib/intake/schema";

function extractClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("```")) {
    return trimmed;
  }
  return trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

function jsonResponse(body: IntakeResponse, status: number): NextResponse {
  return NextResponse.json(body, { status });
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const clientIp = extractClientIp(request);
    // Per-IP rate limiting stays in memory per instance for now; the hard $5 daily
    // spend cap is enforced globally across server instances via Supabase.
    const rateCheck = checkRateLimit(clientIp);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          ok: false,
          reason: `Rate limit exceeded. Try again in ${rateCheck.retryAfterSeconds}s or use the manual form.`,
        } satisfies IntakeResponse,
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
        },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return jsonResponse(
        { ok: false, reason: "Invalid JSON request body." },
        400,
      );
    }

    const parsedRequest = IntakeRequestSchema.safeParse(rawBody);
    if (!parsedRequest.success) {
      const message =
        parsedRequest.error.issues[0]?.message ??
        "Please provide a valid text description (1 to 1000 characters).";
      return jsonResponse({ ok: false, reason: message }, 400);
    }

    const apiKey = process.env.LLM_API_KEY;
    if (!apiKey) {
      return jsonResponse(
        {
          ok: false,
          reason:
            "Plain-English intake is not configured. Please use the manual form.",
        },
        200,
      );
    }

    // Conservative worst-case input estimate (~3 chars/token) + fixed 800 max output tokens.
    const intakeModel = getIntakeModel();
    const estimatedInputTokens = Math.ceil(
      (INTAKE_SYSTEM_PROMPT.length + parsedRequest.data.text.length) / 3,
    );
    const worstCaseCostUsd = estimateMaxCostUsd(
      estimatedInputTokens,
      MAX_INTAKE_OUTPUT_TOKENS,
      intakeModel,
    );

    const reserved = await reserveBudget(worstCaseCostUsd);
    if (!reserved) {
      return jsonResponse({ ok: false, reason: "budget_exhausted" }, 200);
    }

    let rawLlmOutput: string;
    let settledCostUsd = worstCaseCostUsd;

    try {
      rawLlmOutput = await callIntakeLlm(
        parsedRequest.data.text,
        apiKey,
        DEFAULT_LLM_TIMEOUT_MS,
        (usage) => {
          settledCostUsd = estimateMaxCostUsd(
            usage.promptTokens,
            usage.completionTokens,
            intakeModel,
          );
        },
      );
    } catch (error) {
      const isTimeout =
        error instanceof Error && error.name === "AbortError";
      console.warn(
        isTimeout
          ? "Intake LLM request timed out after 10s."
          : "Intake LLM request failed.",
      );
      return jsonResponse(
        {
          ok: false,
          reason: isTimeout
            ? "Intake request timed out. Please use the manual form."
            : "Could not reach the intake model. Please use the manual form.",
        },
        200,
      );
    } finally {
      await settleBudget(worstCaseCostUsd, settledCostUsd);
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripJsonCodeFence(rawLlmOutput));
    } catch {
      return jsonResponse(
        {
          ok: false,
          reason:
            "Intake returned invalid JSON. Please use the manual form.",
        },
        200,
      );
    }

    const validatedPayload = IntakePayloadSchema.safeParse(parsedJson);
    if (!validatedPayload.success) {
      return jsonResponse(
        {
          ok: false,
          reason:
            "Intake output did not match the expected workload format. Please use the manual form.",
        },
        200,
      );
    }

    return jsonResponse({ ok: true, lines: validatedPayload.data.lines }, 200);
  } catch {
    return jsonResponse(
      {
        ok: false,
        reason: "Unable to parse workload right now. Please use the manual form.",
      },
      200,
    );
  }
}
