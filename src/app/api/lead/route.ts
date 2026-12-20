import { NextResponse } from "next/server";
import { LeadInputSchema } from "@/lib/leads/schema";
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

  const parsed = LeadInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    const reason =
      parsed.error.issues[0]?.message ?? "Please enter a valid email address.";
    return NextResponse.json({ ok: false, reason }, { status: 400 });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, reason: "Lead storage is not configured." },
      { status: 503 },
    );
  }

  const result = await supabase.insertLead({
    email: parsed.data.email,
    reportId: parsed.data.reportId,
    source: "results_email_form",
  });

  if (!result.ok) {
    if (result.errorCode === "duplicate") {
      return NextResponse.json({ ok: true }, { status: 200 });
    }
    return NextResponse.json(
      {
        ok: false,
        reason: "Could not save your email right now. Please try again.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
