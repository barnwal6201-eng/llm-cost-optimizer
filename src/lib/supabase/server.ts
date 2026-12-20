import type { PublicReportPayload } from "@/lib/reports/schema";

export interface LeadInsertInput {
  email: string;
  source?: string;
  reportId?: string;
}

export interface StoredReportRow {
  id: string;
  createdAt: string;
  payload: PublicReportPayload;
}

export interface SupabaseServerClient {
  insertLead(input: LeadInsertInput): Promise<{ ok: true } | { ok: false; errorCode?: string }>;
  insertReport(id: string, payload: PublicReportPayload): Promise<boolean>;
  getReportById(id: string): Promise<StoredReportRow | null>;
}

interface SupabaseErrorBody {
  code?: unknown;
  message?: unknown;
}

async function readSupabaseErrorInfo(
  response: Response,
): Promise<{ status: number; code: string; message: string }> {
  let code = `http_${response.status}`;
  let message = response.statusText || "Supabase request failed";
  try {
    const body = (await response.json()) as SupabaseErrorBody;
    if (typeof body.code === "string" && body.code.length > 0) {
      code = body.code;
    }
    if (typeof body.message === "string" && body.message.length > 0) {
      message = body.message;
    }
  } catch {
    // Ignore non-JSON error responses; status/statusText already captured.
  }
  return { status: response.status, code, message };
}

/**
 * Creates a server-only Supabase REST client using `SUPABASE_URL` and
 * `SUPABASE_SERVICE_ROLE_KEY`. Never import this module into client components.
 */
export function getSupabaseServerClient(): SupabaseServerClient | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    return null;
  }

  const baseHeaders = {
    "Content-Type": "application/json",
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
  };

  return {
    async insertLead(
      input: LeadInsertInput,
    ): Promise<{ ok: true } | { ok: false; errorCode?: string }> {
      try {
        const response = await fetch(`${url}/rest/v1/leads`, {
          method: "POST",
          headers: {
            ...baseHeaders,
            Prefer: "return=minimal",
          },
          body: JSON.stringify({
            email: input.email,
            source: input.source ?? null,
            report_id: input.reportId ?? null,
          }),
        });

        if (response.ok) {
          return { ok: true };
        }

        if (response.status === 409) {
          return { ok: false, errorCode: "duplicate" };
        }

        const errorInfo = await readSupabaseErrorInfo(response);
        console.error("Supabase insert failed (leads):", errorInfo);
        return { ok: false, errorCode: "db_error" };
      } catch (error) {
        console.error("Supabase insert error (leads):", {
          code: "network_error",
          message: error instanceof Error ? error.message : "Unknown error",
        });
        return { ok: false, errorCode: "network_error" };
      }
    },

    async insertReport(
      id: string,
      payload: PublicReportPayload,
    ): Promise<boolean> {
      try {
        const response = await fetch(`${url}/rest/v1/reports`, {
          method: "POST",
          headers: {
            ...baseHeaders,
            Prefer: "return=minimal",
          },
          body: JSON.stringify({
            id,
            payload,
          }),
        });
        if (!response.ok) {
          const errorInfo = await readSupabaseErrorInfo(response);
          console.error("Supabase insert failed (reports):", errorInfo);
          return false;
        }
        return true;
      } catch (error) {
        console.error("Supabase insert error (reports):", {
          code: "network_error",
          message: error instanceof Error ? error.message : "Unknown error",
        });
        return false;
      }
    },

    async getReportById(id: string): Promise<StoredReportRow | null> {
      try {
        const query = `id=eq.${encodeURIComponent(id)}&select=id,created_at,payload&limit=1`;
        const response = await fetch(`${url}/rest/v1/reports?${query}`, {
          method: "GET",
          headers: baseHeaders,
          cache: "no-store",
        });

        if (!response.ok) {
          return null;
        }

        const rows = (await response.json()) as Array<{
          id: string;
          created_at: string;
          payload: PublicReportPayload;
        }>;
        const first = rows[0];
        if (!first) {
          return null;
        }

        return {
          id: first.id,
          createdAt: first.created_at,
          payload: first.payload,
        };
      } catch {
        return null;
      }
    },
  };
}
