import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { PublicReportPayloadSchema } from "@/lib/reports/schema";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request): Promise<NextResponse> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, reason: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = PublicReportPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        reason: "Could not save this report because the report data is invalid.",
      },
      { status: 400 },
    );
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, reason: "Report storage is not configured." },
      { status: 503 },
    );
  }

  const id = crypto.randomBytes(9).toString("base64url");
  const saved = await supabase.insertReport(id, parsed.data);
  if (!saved) {
    return NextResponse.json(
      {
        ok: false,
        reason: "Could not save this report right now. Please try again.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, id }, { status: 201 });
}
