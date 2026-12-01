import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createReportInputSchema } from "@/lib/satsang/validation";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const rateLimited = enforceApiRateLimit({
    request,
    bucket: "satsang_report_create",
    userId: user.id,
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createReportInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid report parameters." },
      { status: 400 }
    );
  }

  const insertRes = await supabase.from("satsang_reports").insert({
    reporter_id: user.id,
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    reason: parsed.data.reason,
    details: parsed.data.details || null,
  });

  if (insertRes.error) {
    return NextResponse.json({ error: insertRes.error.message }, { status: 400 });
  }

  return NextResponse.json({
    success: true,
    message: "Thank you for helping maintain a peaceful, respectful devotional environment.",
  });
}
