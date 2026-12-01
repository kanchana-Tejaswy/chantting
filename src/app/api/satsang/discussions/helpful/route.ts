import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toggleHelpfulReplySchema } from "@/lib/satsang/validation";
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
    bucket: "satsang_helpful_toggle",
    userId: user.id,
    limit: 60,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = toggleHelpfulReplySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid helpful toggle parameters." }, { status: 400 });
  }

  // Call the dedicated SECURITY DEFINER RPC function with full database-level verification
  const { data, error } = await (supabase as any).rpc("toggle_discussion_reply_helpful", {
    p_reply_id: parsed.data.replyId,
    p_is_helpful: parsed.data.isHelpful,
  });

  if (error) {
    const isForbidden =
      error.message?.includes("Only the discussion author") ||
      error.message?.includes("cannot mark your own reply");
    return NextResponse.json(
      { error: error.message },
      { status: isForbidden ? 403 : 400 }
    );
  }

  revalidatePath("/rooms");

  return NextResponse.json({
    success: true,
    isHelpful: data?.is_helpful ?? parsed.data.isHelpful,
    helpfulCount: data?.helpful_count ?? 0,
  });
}
