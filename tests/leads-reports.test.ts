import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as postLead } from "../src/app/api/lead/route";
import { POST as postReport } from "../src/app/api/report/route";
import { summariseWorkloadResults } from "../src/lib/cost/results";
import type { IntakeWorkloadLine } from "../src/lib/intake/schema";
import { LeadInputSchema } from "../src/lib/leads/schema";
import {
  buildReportPayload,
  PublicReportPayloadSchema,
  ReportPayloadSchema,
} from "../src/lib/reports/schema";
import * as supabaseServer from "../src/lib/supabase/server";

function buildValidReportPayload() {
  return summariseWorkloadResults([
    {
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.25,
    },
  ]);
}

describe("Lead and public report schemas & routes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lead schema rejects invalid emails and accepts valid email", () => {
    expect(LeadInputSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
    expect(LeadInputSchema.safeParse({ email: "" }).success).toBe(false);

    const tooLongEmail = `${"a".repeat(246)}@test.com`; // 255 chars (> 254)
    expect(LeadInputSchema.safeParse({ email: tooLongEmail }).success).toBe(false);

    const validWithoutReport = LeadInputSchema.safeParse({
      email: "user@example.com",
    });
    expect(validWithoutReport.success).toBe(true);

    const validWithReport = LeadInputSchema.safeParse({
      email: "user@example.com",
      reportId: "abcDEF123456",
    });
    expect(validWithReport.success).toBe(true);
  });

  it("report schema accepts valid summary and rejects free-text fields and extra keys (.strict)", () => {
    const validPayload = buildValidReportPayload();
    expect(PublicReportPayloadSchema.safeParse(validPayload).success).toBe(true);

    const withDescription = {
      ...validPayload,
      description: "raw user intake text",
    };
    expect(PublicReportPayloadSchema.safeParse(withDescription).success).toBe(false);

    const withEmail = {
      ...validPayload,
      email: "user@example.com",
    };
    expect(PublicReportPayloadSchema.safeParse(withEmail).success).toBe(false);

    const withNestedExtraKey = {
      ...validPayload,
      leverTotals: {
        ...validPayload.leverTotals,
        extraKey: 123,
      },
    };
    expect(PublicReportPayloadSchema.safeParse(withNestedExtraKey).success).toBe(false);
  });

  it("/api/lead returns ok: false for invalid input without touching Supabase", async () => {
    const insertLead = vi.fn();
    const getClientSpy = vi
      .spyOn(supabaseServer, "getSupabaseServerClient")
      .mockReturnValue({
        insertLead,
        insertReport: vi.fn(),
        getReportById: vi.fn(),
      });

    const req = new Request("http://localhost/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "invalid-email" }),
    });

    const res = await postLead(req);
    const data = (await res.json()) as { ok: boolean; reason?: string };

    expect(res.status).toBe(400);
    expect(data.ok).toBe(false);
    expect(data.reason).toBeTruthy();
    expect(getClientSpy).not.toHaveBeenCalled();
    expect(insertLead).not.toHaveBeenCalled();
  });

  it("/api/lead returns ok: true when valid input is submitted", async () => {
    const insertLead = vi.fn().mockResolvedValue({ ok: true });
    vi.spyOn(supabaseServer, "getSupabaseServerClient").mockReturnValue({
      insertLead,
      insertReport: vi.fn(),
      getReportById: vi.fn(),
    });

    const req = new Request("http://localhost/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "founder@example.com", reportId: "abc123456789" }),
    });

    const res = await postLead(req);
    const data = (await res.json()) as { ok: boolean };

    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(insertLead).toHaveBeenCalledTimes(1);
    expect(insertLead).toHaveBeenCalledWith({
      email: "founder@example.com",
      source: "results_email_form",
      reportId: "abc123456789",
    });
  });

  it("/api/report rejects extra keys without touching DB and stores valid payloads with 10+ char id", async () => {
    const insertReport = vi.fn().mockResolvedValue(true);
    const getClientSpy = vi
      .spyOn(supabaseServer, "getSupabaseServerClient")
      .mockReturnValue({
        insertLead: vi.fn(),
        insertReport,
        getReportById: vi.fn(),
      });

    const invalidReq = new Request("http://localhost/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...buildValidReportPayload(),
        text: "secret free text",
      }),
    });

    const invalidRes = await postReport(invalidReq);
    const invalidData = (await invalidRes.json()) as { ok: boolean; reason?: string };

    expect(invalidRes.status).toBe(400);
    expect(invalidData.ok).toBe(false);
    expect(getClientSpy).not.toHaveBeenCalled();
    expect(insertReport).not.toHaveBeenCalled();

    const validPayload = buildValidReportPayload();
    const validReq = new Request("http://localhost/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validPayload),
    });

    const validRes = await postReport(validReq);
    const validData = (await validRes.json()) as { ok: boolean; id?: string };

    expect(validRes.status).toBe(201);
    expect(validData.ok).toBe(true);
    expect(typeof validData.id).toBe("string");
    expect((validData.id ?? "").length).toBeGreaterThanOrEqual(10);
    expect(insertReport).toHaveBeenCalledTimes(1);
  });

  it("buildReportPayload strips provider and inferred from real 1-line calculator results so ReportPayloadSchema.safeParse passes", () => {
    const intakeLine: IntakeWorkloadLine = {
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.25,
      inferred: ["avgInputTokens", "avgOutputTokens"],
    };

    const result = summariseWorkloadResults([intakeLine]);

    // Raw calculator output carrying IntakeWorkloadLine fields fails strict schema
    expect(ReportPayloadSchema.safeParse(result).success).toBe(false);

    // Whitelisted report payload strips provider/inferred and passes strict schema
    const payload = buildReportPayload(result);
    const parsed = ReportPayloadSchema.safeParse(payload);
    expect(parsed.success).toBe(true);

    const savedLine = payload.lineEntries[0].report.line as unknown as Record<
      string,
      unknown
    >;
    expect("provider" in savedLine).toBe(false);
    expect("inferred" in savedLine).toBe(false);
  });

  it("/api/report returns a plain user-facing error without raw zod keys on invalid payload", async () => {
    const intakeLine: IntakeWorkloadLine = {
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.25,
      inferred: ["avgInputTokens"],
    };
    const rawResult = summariseWorkloadResults([intakeLine]);

    const req = new Request("http://localhost/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rawResult),
    });

    const res = await postReport(req);
    const data = (await res.json()) as { ok: boolean; reason?: string };

    expect(res.status).toBe(400);
    expect(data.ok).toBe(false);
    expect(data.reason).toBeTruthy();
    expect(data.reason).not.toMatch(/unrecognized|provider|inferred/i);
  });

  it("builds valid strict report payload from 1-line Opus 5.5 10k agentic must_stay_frontier result", () => {
    const opusIntakeLine: IntakeWorkloadLine = {
      provider: "anthropic",
      modelId: "claude-opus-5-5",
      requestsPerMonth: 10_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 1_000,
      taskType: "agentic",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0.4,
      batchableShare: 0,
      inferred: ["avgInputTokens", "avgOutputTokens"],
    };

    const result = summariseWorkloadResults([opusIntakeLine]);
    expect(ReportPayloadSchema.safeParse(result).success).toBe(false);

    const payload = buildReportPayload(result);
    const parsed = ReportPayloadSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    expect(payload.lineEntries[0].report.line.modelId).toBe("claude-opus-5-5");
    expect(payload.lineEntries[0].report.line.taskType).toBe("agentic");
    expect(payload.lineEntries[0].report.line.qualityRequirement).toBe(
      "must_stay_frontier",
    );
    expect(payload.lineEntries[0].report.line.requestsPerMonth).toBe(10_000);
  });

  it("logs Supabase error code and message without secrets when insertReport fails", async () => {
    const originalUrl = process.env.SUPABASE_URL;
    const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "super-secret-service-key";

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          code: "42P01",
          message: 'relation "public.reports" does not exist',
        }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      ),
    );

    try {
      const client = supabaseServer.getSupabaseServerClient();
      expect(client).not.toBeNull();
      const ok = await client!.insertReport(
        "report123456",
        buildReportPayload(buildValidReportPayload()),
      );
      expect(ok).toBe(false);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(errorSpy).toHaveBeenCalledTimes(1);
      const logged = JSON.stringify(errorSpy.mock.calls[0]);
      expect(logged).toContain("42P01");
      expect(logged).toContain('relation \\"public.reports\\" does not exist');
      expect(logged).not.toContain("super-secret-service-key");
    } finally {
      if (originalUrl === undefined) {
        delete process.env.SUPABASE_URL;
      } else {
        process.env.SUPABASE_URL = originalUrl;
      }
      if (originalKey === undefined) {
        delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      } else {
        process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
      }
    }
  });
});
